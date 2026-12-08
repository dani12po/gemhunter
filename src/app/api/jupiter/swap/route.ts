/**
 * POST /api/jupiter/swap
 *
 * Server-side proxy for the Jupiter Swap API.
 * The JUPITER_API_KEY stays server-side (SEC-05 remediation) — the browser
 * never sees it and never calls api.jup.ag directly.
 *
 * Security:
 * - Body size cap: 32 KB
 * - userPublicKey / feeAccount validated as base58 addresses
 * - platformFeeBps bounded to 0–1000
 * - Per-IP rate limit: 30 req/min (shared module)
 * - 15 s upstream timeout
 * - The returned swap transaction is unsigned — signing stays in the user wallet.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getFeeParamsForMint } from '@/lib/fees/jupiterFee';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/security/rateLimit';
import { RATE_LIMITS } from '@/lib/security/rateLimits';
import { fail, getRequestId } from '@/lib/api/respond';

export const runtime = 'nodejs';

const JUPITER_SWAP_URL = 'https://api.jup.ag/swap/v1/swap';

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const MAX_BODY_BYTES = 32 * 1024;

const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

interface SwapRequestBody {
  quoteResponse?: unknown;
  userPublicKey?: unknown;
  wrapAndUnwrapSol?: unknown;
  dynamicComputeUnitLimit?: unknown;
  prioritizationFeeLamports?: unknown;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const requestId = getRequestId(req);
  const ip = getClientIp(req);
  const cfg = RATE_LIMITS['jupiter/swap'];
  const rl = checkRateLimit('jupiter/swap', ip, cfg.max, cfg.windowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: { code: 'RATE_LIMITED', message: 'Too many requests', requestId } },
      { status: 429, headers: { ...rateLimitHeaders(rl, cfg.max), ...BASE_HEADERS, 'X-Request-Id': requestId } },
    );
  }

  let body: SwapRequestBody;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) {
      return fail('INVALID_PARAMS', 'Request body too large', 413, requestId);
    }
    body = JSON.parse(raw) as SwapRequestBody;
  } catch {
    return fail('INVALID_PARAMS', 'Invalid JSON body', 400, requestId);
  }

  if (body.quoteResponse === null || typeof body.quoteResponse !== 'object') {
    return fail('INVALID_PARAMS', 'quoteResponse is required', 400, requestId);
  }
  if (typeof body.userPublicKey !== 'string' || !BASE58_RE.test(body.userPublicKey)) {
    return fail('INVALID_PARAMS', 'Invalid userPublicKey', 400, requestId);
  }

  // Derive outputMint from quoteResponse to look up server-side fee params
  const quoteResponseObj = body.quoteResponse as { outputMint?: string };
  const outputMint = typeof quoteResponseObj.outputMint === 'string' ? quoteResponseObj.outputMint : '';
  const feeParams = getFeeParamsForMint(outputMint);

  // Forward an allowlisted subset only — never echo unknown fields upstream.
  const upstreamBody: Record<string, unknown> = {
    quoteResponse: body.quoteResponse,
    userPublicKey: body.userPublicKey,
    wrapAndUnwrapSol: body.wrapAndUnwrapSol === true,
    dynamicComputeUnitLimit: body.dynamicComputeUnitLimit === true,
    prioritizationFeeLamports: body.prioritizationFeeLamports === 'auto' ? 'auto' : undefined,
  };
  if ('feeAccount' in feeParams) {
    upstreamBody.feeAccount = feeParams.feeAccount;
    upstreamBody.platformFeeBps = feeParams.platformFeeBps;
  }

  const apiKey = process.env.JUPITER_API_KEY;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15_000);

  try {
    const res = await fetch(JUPITER_SWAP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { 'x-api-key': apiKey } : {}),
      },
      body: JSON.stringify(upstreamBody),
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
    const feesApplied = 'feeAccount' in feeParams;
    const headers = new Headers(BASE_HEADERS);
    headers.set('X-Request-Id', requestId);
    return NextResponse.json({ ...(data as object), feesApplied }, { headers });
  } catch {
    clearTimeout(timeoutId);
    return fail('UPSTREAM_ERROR', 'Jupiter swap unavailable', 502, requestId);
  }
}
