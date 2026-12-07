/**
 * GET /api/auth/challenge?wallet=<base58>
 *
 * Issues a stateless sign-in challenge (no server-side storage):
 *   message       — canonical text the wallet must sign
 *   challengeToken — base64url(payload).HMAC — carries its own 120 s TTL
 *   expiresAt     — Unix ms
 *
 * Security:
 * - HMAC-signed with SUBSCRIPTION_VERIFIER_SECRET (never NEXT_PUBLIC_)
 * - Rate limit: 10 req/min per IP (shared limiter with pruning)
 * - Cache-Control: no-store
 */

import { NextRequest, NextResponse } from 'next/server';
import { createChallenge } from '@/lib/security/challenge';
import { checkRateLimit } from '@/lib/security/rateLimit';

export const dynamic = 'force-dynamic';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'",
};

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const headers = new Headers(BASE_HEADERS);

  const ip = getClientIp(req);
  const rl = checkRateLimit('auth-challenge-ip', ip, 10);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limit_exceeded', resetAt: rl.resetAt },
      { status: 429, headers },
    );
  }

  if (!process.env.SUBSCRIPTION_VERIFIER_SECRET) {
    return NextResponse.json(
      { error: 'Server auth secret is not configured' },
      { status: 500, headers },
    );
  }

  const { searchParams } = new URL(req.url);
  const wallet = searchParams.get('wallet');
  if (!wallet || !SOLANA_ADDRESS_RE.test(wallet)) {
    return NextResponse.json(
      { error: 'Invalid or missing wallet address' },
      { status: 400, headers },
    );
  }

  const host = req.headers.get('host') ?? 'unknown';

  try {
    const challenge = createChallenge(wallet, host);
    return NextResponse.json(
      {
        message: challenge.message,
        challengeToken: challenge.challengeToken,
        expiresAt: challenge.expiresAt,
        ttl: 120,
      },
      { headers },
    );
  } catch {
    return NextResponse.json({ error: 'Challenge failed' }, { status: 500, headers });
  }
}
