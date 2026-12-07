/**
 * POST /api/auth/session
 *
 * Body: { wallet, message, signature (base64), challengeToken }
 *
 * Verifies the HMAC challenge token (constant-time), reconstructs the canonical
 * message server-side, verifies the Ed25519 wallet signature, checks the
 * on-chain entitlement, and issues a wallet-bound entitlement proof
 * (sub/aud/iat/exp/plan). No session state is stored on the server.
 *
 * Security:
 * - timingSafeEqual for all HMAC comparisons
 * - The client-sent `message` is never trusted — only the token reconstruction
 * - Rate limit: 10 req/min per IP
 * - Never logs wallet, signature, or message content
 */

import { NextRequest, NextResponse } from 'next/server';
import { Connection, PublicKey } from '@solana/web3.js';
import { verifyChallengeToken, verifyWalletSignature } from '@/lib/security/challenge';
import { verifyEntitlement, createEntitlementProof } from '@/lib/subscription/verifier';
import { checkRateLimit } from '@/lib/security/rateLimit';

export const dynamic = 'force-dynamic';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const PROOF_TTL_SECONDS = 300;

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

interface SessionBody {
  wallet?: unknown;
  message?: unknown;
  signature?: unknown;
  challengeToken?: unknown;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const headers = new Headers(BASE_HEADERS);

  const ip = getClientIp(req);
  const rl = checkRateLimit('auth-session-ip', ip, 10);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limit_exceeded', resetAt: rl.resetAt },
      { status: 429, headers },
    );
  }

  let body: SessionBody;
  try {
    body = (await req.json()) as SessionBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400, headers });
  }

  const wallet = typeof body.wallet === 'string' ? body.wallet : '';
  const signature = typeof body.signature === 'string' ? body.signature : '';
  const challengeToken = typeof body.challengeToken === 'string' ? body.challengeToken : '';
  // `message` from the client is informational only — the server reconstructs it.

  if (!wallet || !SOLANA_ADDRESS_RE.test(wallet)) {
    return NextResponse.json({ error: 'Invalid or missing wallet' }, { status: 400, headers });
  }
  try {
    new PublicKey(wallet);
  } catch {
    return NextResponse.json({ error: 'Invalid wallet' }, { status: 400, headers });
  }
  if (!signature || !challengeToken) {
    return NextResponse.json(
      { error: 'Missing signature or challengeToken' },
      { status: 400, headers },
    );
  }

  // 1. Challenge token: HMAC + expiry + wallet match
  const verified = verifyChallengeToken(wallet, challengeToken);
  if (!verified.valid) {
    return NextResponse.json(
      { error: 'AUTH_INVALID', reason: verified.reason },
      { status: 401, headers },
    );
  }

  // 2. Ed25519 signature over the server-reconstructed message
  if (!verifyWalletSignature(wallet, verified.message, signature)) {
    return NextResponse.json(
      { error: 'AUTH_INVALID', reason: 'bad_signature' },
      { status: 401, headers },
    );
  }

  // 3. On-chain entitlement → wallet-bound proof
  const rpcUrl = process.env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com';
  const connection = new Connection(rpcUrl, 'confirmed');
  const entitlement = await verifyEntitlement(wallet, connection);

  try {
    const proof = createEntitlementProof(entitlement, wallet);
    return NextResponse.json(
      {
        proof,
        plan: entitlement.plan,
        expiryTs: entitlement.expiryTs,
        isActive: entitlement.isActive,
        source: entitlement.source,
        expiresIn: PROOF_TTL_SECONDS,
      },
      { headers },
    );
  } catch {
    return NextResponse.json({ error: 'Session failed' }, { status: 500, headers });
  }
}
