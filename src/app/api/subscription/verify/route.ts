/**
 * GET /api/subscription/verify?wallet=<address>
 *
 * READ-ONLY entitlement check for UI display. It no longer issues a proof —
 * proofs are only issued by POST /api/auth/session after an Ed25519 wallet
 * signature (GH-S02 fix). Response: { plan, expiryTs, isActive, source }.
 *
 * Security:
 * - Never logs wallet address
 * - In-memory rate limit: 10 req/min per IP (shared limiter with pruning)
 * - In-memory cache: 60s TTL per wallet
 * - Cache-Control: no-store (subscription state must not be CDN-cached)
 */

import { NextResponse } from 'next/server';
import { Connection, PublicKey } from '@solana/web3.js';
import { verifyEntitlement } from '@/lib/subscription/verifier';
import { checkRateLimit } from '@/lib/security/rateLimit';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

// ─── In-memory rate limiter: 10 req/min per IP (shared module) ───────────────

const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 60_000;

// ─── In-memory cache: 60s TTL per wallet ─────────────────────────────────────

interface CacheEntry {
  result:   Awaited<ReturnType<typeof verifyEntitlement>>;
  cachedAt: number;
}

const verifyCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60_000;

function getCached(wallet: string): CacheEntry['result'] | null {
  const entry = verifyCache.get(wallet);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
    verifyCache.delete(wallet);
    return null;
  }
  return entry.result;
}

function setCache(wallet: string, result: CacheEntry['result']): void {
  verifyCache.set(wallet, { result, cachedAt: Date.now() });
}

// ─── Helper: get client IP ───────────────────────────────────────────────────

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

// ─── Route handler ────────────────────────────────────────────────────────────

const BASE_HEADERS = {
  'Cache-Control':       'no-store',
  'Content-Security-Policy': "default-src 'none'",
};

export async function GET(request: Request): Promise<NextResponse> {
  const headers = new Headers(BASE_HEADERS);

  // Rate limit by IP
  const ip = getClientIp(request);
  const rateCheck = checkRateLimit('subscription-verify-ip', ip, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: 'rate_limit_exceeded', resetAt: rateCheck.resetAt },
      { status: 429, headers },
    );
  }

  // Parse and validate wallet query param
  const { searchParams } = new URL(request.url);
  const wallet = searchParams.get('wallet');

  if (!wallet || !SOLANA_ADDRESS_RE.test(wallet)) {
    return NextResponse.json(
      { error: 'Invalid or missing wallet address' },
      { status: 400, headers },
    );
  }

  // Validate as PublicKey
  try {
    new PublicKey(wallet);
  } catch {
    return NextResponse.json(
      { error: 'Invalid wallet address' },
      { status: 400, headers },
    );
  }

  // Check in-memory cache
  const cached = getCached(wallet);
  if (cached) {
    return NextResponse.json(
      {
        plan:       cached.plan,
        expiryTs:   cached.expiryTs,
        isActive:   cached.isActive,
        source:     cached.source,
      },
      { headers },
    );
  }

  // Resolve RPC connection
  const rpcUrl =
    process.env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com';
  const connection = new Connection(rpcUrl, 'confirmed');

  // Verify entitlement (never log wallet)
  const result = await verifyEntitlement(wallet, connection);
  setCache(wallet, result);

  return NextResponse.json(
    {
      plan:     result.plan,
      expiryTs: result.expiryTs,
      isActive: result.isActive,
      source:   result.source,
    },
    { headers },
  );
}
