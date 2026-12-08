/**
 * GET /api/jupiter/quote
 *
 * Server-side proxy for the Jupiter Quote API.
 * The JUPITER_API_KEY lives in a server env var (no NEXT_PUBLIC_ prefix),
 * so it is never shipped to the browser bundle (SEC-05 remediation).
 *
 * Security:
 * - Strict query param validation (base58 mints, integer amount, bounded slippage)
 * - Per-IP rate limit: 60 req/min
 * - 10 s upstream timeout
 * - No key, wallet, or request content is logged
 */

import { NextRequest, NextResponse } from 'next/server';
import { getFeeParamsForMint } from '@/lib/fees/jupiterFee';

const JUPITER_QUOTE_URL = 'https://api.jup.ag/swap/v1/quote';

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

// ─── Per-IP rate limit: 60 req/min ───────────────────────────────────────────

interface RateLimitEntry {
  count: number;
  resetAt: number;
}
const rateLimitMap = new Map<string, RateLimitEntry>();
const RATE_LIMIT_MAX = 60;
const RATE_WINDOW_MS = 60_000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || entry.resetAt < now) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count += 1;
  return true;
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

const BASE_HEADERS = {
  'Cache-Control': 'no-store',
};

export async function GET(req: NextRequest): Promise<NextResponse> {
  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: 'rate_limit_exceeded' },
      { status: 429, headers: BASE_HEADERS },
    );
  }

  const { searchParams } = new URL(req.url);

  const inputMint = searchParams.get('inputMint') ?? '';
  const outputMint = searchParams.get('outputMint') ?? '';
  const amount = searchParams.get('amount') ?? '';
  const slippageBps = searchParams.get('slippageBps');
  // Client must NOT supply platformFeeBps — server derives it from env.
  // Return 400 for stale clients that still send it with an out-of-range value.
  const clientPlatformFeeBps = searchParams.get('platformFeeBps');
  if (clientPlatformFeeBps !== null) {
    const bps = parseInt(clientPlatformFeeBps, 10);
    if (!Number.isInteger(bps) || bps > 1000) {
      return NextResponse.json(
        { error: 'platformFeeBps must not be supplied by the client' },
        { status: 400, headers: BASE_HEADERS },
      );
    }
    // Silently drop valid values — server will derive the correct value below
  }

  if (!BASE58_RE.test(inputMint) || !BASE58_RE.test(outputMint)) {
    return NextResponse.json(
      { error: 'Invalid mint address' },
      { status: 400, headers: BASE_HEADERS },
    );
  }
  if (!/^\d{1,20}$/.test(amount)) {
    return NextResponse.json({ error: 'Invalid amount' }, { status: 400, headers: BASE_HEADERS });
  }
  if (slippageBps !== null && !/^\d{1,4}$/.test(slippageBps)) {
    return NextResponse.json(
      { error: 'Invalid slippageBps' },
      { status: 400, headers: BASE_HEADERS },
    );
  }

  // Derive fee params server-side from env — never trust client-supplied values
  const feeParams = getFeeParamsForMint(outputMint);

  // Build upstream URL from validated components only — no raw interpolation
  const upstreamUrl = new URL(JUPITER_QUOTE_URL);
  upstreamUrl.searchParams.set('inputMint', inputMint);
  upstreamUrl.searchParams.set('outputMint', outputMint);
  upstreamUrl.searchParams.set('amount', amount);
  if (slippageBps !== null) upstreamUrl.searchParams.set('slippageBps', slippageBps);
  if ('feeAccount' in feeParams) {
    upstreamUrl.searchParams.set('platformFeeBps', String(feeParams.platformFeeBps));
    upstreamUrl.searchParams.set('feeAccount', feeParams.feeAccount);
  }

  const apiKey = process.env.JUPITER_API_KEY;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(upstreamUrl, {
      headers: apiKey ? { 'x-api-key': apiKey } : undefined,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            data && typeof data === 'object' && 'error' in data
              ? (data as { error: unknown }).error
              : `Upstream error ${res.status}`,
        },
        { status: res.status, headers: BASE_HEADERS },
      );
    }
    // Augment response with whether platform fee was applied
    const feesApplied = 'feeAccount' in feeParams;
    return NextResponse.json({ ...(data as object), feesApplied }, { headers: BASE_HEADERS });
  } catch {
    clearTimeout(timeoutId);
    return NextResponse.json(
      { error: 'Jupiter quote unavailable' },
      { status: 502, headers: BASE_HEADERS },
    );
  }
}
