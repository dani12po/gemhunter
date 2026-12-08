/**
 * GET /api/jupiter/quote
 *
 * Server-side proxy for the Jupiter Quote API.
 * The JUPITER_API_KEY lives in a server env var (no NEXT_PUBLIC_ prefix),
 * so it is never shipped to the browser bundle (SEC-05 remediation).
 *
 * Security:
 * - Strict query param validation (base58 mints, integer amount, bounded slippage)
 * - Per-IP rate limit: 60 req/min (shared module)
 * - 10 s upstream timeout
 * - No key, wallet, or request content is logged
 */

import { NextRequest, NextResponse } from 'next/server';
import { getFeeParamsForMint } from '@/lib/fees/jupiterFee';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/security/rateLimit';
import { RATE_LIMITS } from '@/lib/security/rateLimits';
import { fail, getRequestId } from '@/lib/api/respond';

export const runtime = 'nodejs';

const JUPITER_QUOTE_URL = 'https://api.jup.ag/swap/v1/quote';

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestId = getRequestId(req);
  const ip = getClientIp(req);
  const cfg = RATE_LIMITS['jupiter/quote'];
  const rl = checkRateLimit('jupiter/quote', ip, cfg.max, cfg.windowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: { code: 'RATE_LIMITED', message: 'Too many requests', requestId } },
      { status: 429, headers: { ...rateLimitHeaders(rl, cfg.max), ...BASE_HEADERS, 'X-Request-Id': requestId } },
    );
  }

  const { searchParams } = new URL(req.url);

  const inputMint = searchParams.get('inputMint') ?? '';
  const outputMint = searchParams.get('outputMint') ?? '';
  const amount = searchParams.get('amount') ?? '';
  const slippageBps = searchParams.get('slippageBps');
  // Client must NOT supply platformFeeBps — server derives it from env.
  const clientPlatformFeeBps = searchParams.get('platformFeeBps');
  if (clientPlatformFeeBps !== null) {
    const bps = parseInt(clientPlatformFeeBps, 10);
    if (!Number.isInteger(bps) || bps > 1000) {
      return fail('INVALID_PARAMS', 'platformFeeBps must not be supplied by the client', 400, requestId);
    }
    // Silently drop valid values — server derives the correct value below
  }

  if (!BASE58_RE.test(inputMint) || !BASE58_RE.test(outputMint)) {
    return fail('INVALID_PARAMS', 'Invalid mint address', 400, requestId);
  }
  if (!/^\d{1,20}$/.test(amount)) {
    return fail('INVALID_PARAMS', 'Invalid amount', 400, requestId);
  }
  if (slippageBps !== null && !/^\d{1,4}$/.test(slippageBps)) {
    return fail('INVALID_PARAMS', 'Invalid slippageBps', 400, requestId);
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
      return fail(
        'UPSTREAM_ERROR',
        data && typeof data === 'object' && 'error' in data
          ? String((data as { error: unknown }).error)
          : `Upstream error ${res.status}`,
        res.status,
        requestId,
      );
    }
    // Augment response with whether platform fee was applied
    const feesApplied = 'feeAccount' in feeParams;
    const headers = new Headers(BASE_HEADERS);
    headers.set('X-Request-Id', requestId);
    return NextResponse.json({ ...(data as object), feesApplied }, { headers });
  } catch {
    clearTimeout(timeoutId);
    return fail('UPSTREAM_ERROR', 'Jupiter quote unavailable', 502, requestId);
  }
}
