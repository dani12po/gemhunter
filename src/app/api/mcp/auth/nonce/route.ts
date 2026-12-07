/**
 * GET /api/mcp/auth/nonce?wallet=<base58address>
 *
 * @deprecated Use GET /api/auth/challenge instead (GH-S02 fix).
 * Issues a one-time nonce for wallet signature auth.
 * Rate limit: 20 req/min per IP.
 * Cache-Control: no-store (nonces must not be cached).
 */

import { NextRequest, NextResponse } from 'next/server';
import { generateNonce } from '../../../../../lib/mcp/auth';
import { checkRateLimit } from '../../../../../lib/security/rateLimit';

export const dynamic = 'force-dynamic';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const NONCE_TTL_SECONDS = 300; // 5 minutes

const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'",
  'Deprecation': 'true',
  'Link': '</api/auth/challenge>; rel="successor-version"',
};

export async function GET(req: NextRequest): Promise<NextResponse> {
  const headers = new Headers(BASE_HEADERS);

  // Rate limit by IP
  const ip = getClientIp(req);
  const rateCheck = checkRateLimit('mcp-nonce-ip', ip, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: 'rate_limit_exceeded', resetAt: rateCheck.resetAt },
      { status: 429, headers },
    );
  }

  // Validate wallet query param
  const { searchParams } = new URL(req.url);
  const wallet = searchParams.get('wallet');
  if (!wallet || !SOLANA_ADDRESS_RE.test(wallet)) {
    return NextResponse.json(
      { error: 'Invalid or missing wallet address' },
      { status: 400, headers },
    );
  }

  const { nonce, expiresAt } = generateNonce(wallet);

  return NextResponse.json(
    {
      nonce,
      expiresAt,
      ttl: NONCE_TTL_SECONDS,
      message: `Sign this nonce with your wallet to authenticate: ${nonce}`,
      _deprecated: true,
      _successor: '/api/auth/challenge',
    },
    { headers },
  );
}

// ─── CORS: restrictive pre-flight (GET only; no wildcard) ────────────────────

export async function OPTIONS(_req: NextRequest): Promise<NextResponse> {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGIN ?? 'https://gemhunter.app',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    },
  });
}
