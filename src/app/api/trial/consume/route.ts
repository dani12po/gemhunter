/**
 * POST /api/trial/consume
 *
 * Server-enforced trial consumption (P06).
 *
 * Body: { feature: PremiumFeatureId, resourceKey: string }
 *
 * Identity: Bearer entitlement proof (wallet) > signed visitor cookie.
 * Secondary limiter: coarse IP hash (24h window).
 *
 * Responses:
 *   200 { allowed: true,  mode: 'plan'  | 'trial', remaining, grant?, grantExpiresAt? }
 *   200 { allowed: false, mode: 'locked', remaining: 0 }   ← trial exhausted (not an error)
 *   400 { error: '…' }
 *   429 Too many requests
 *
 * This route NEVER returns premium data itself — it returns the access
 * decision and a short-lived signed grant. The premium routes verify the
 * grant before serving payloads.
 */

import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/security/rateLimit';
import { RATE_LIMITS } from '@/lib/security/rateLimits';
import {
  resolveTrialIdentity,
  consumeTrial,
  parseConsumeBody,
} from '@/lib/entitlements/trialEngine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RL = RATE_LIMITS['trial/consume'];

export async function POST(request: NextRequest): Promise<NextResponse> {
  // 1. Rate limit: 20/min/IP
  const ip = getClientIp(request);
  const rl = checkRateLimit('trial/consume', ip, RL.max, RL.windowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl, RL.max) },
    );
  }

  // 2. Parse body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = parseConsumeBody(body);
  if ('error' in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  // 3. Resolve identity (proof > cookie; issues a visitor cookie when new)
  const identity = await resolveTrialIdentity(request);

  // 4. Consume (fail closed on counter errors for free plans)
  const result = await consumeTrial(identity, parsed.feature, parsed.resourceKey);

  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (identity.setCookieHeader) {
    headers.set('Set-Cookie', identity.setCookieHeader);
  }

  return NextResponse.json(
    {
      allowed: result.allowed,
      mode: result.mode,
      remaining: result.remaining,
      used: result.used,
      grant: result.grant,
      grantExpiresAt: result.grantExpiresAt,
      feature: parsed.feature,
    },
    { headers },
  );
}
