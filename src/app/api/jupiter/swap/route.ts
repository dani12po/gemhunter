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
 * - Per-IP rate limit: 30 req/min
 * - 15 s upstream timeout
 * - The returned swap transaction is unsigned — signing stays in the user wallet.
 */

import { NextRequest, NextResponse } from 'next/server';

const JUPITER_SWAP_URL = 'https://api.jup.ag/swap/v1/swap';

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const MAX_BODY_BYTES = 32 * 1024;

// ─── Per-IP rate limit: 30 req/min ───────────────────────────────────────────

interface RateLimitEntry {
  count: number;
  resetAt: number;
}
const rateLimitMap = new Map<string, RateLimitEntry>();
const RATE_LIMIT_MAX = 30;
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

interface SwapRequestBody {
  quoteResponse?: unknown;
  userPublicKey?: unknown;
  wrapAndUnwrapSol?: unknown;
  feeAccount?: unknown;
  platformFeeBps?: unknown;
  dynamicComputeUnitLimit?: unknown;
  prioritizationFeeLamports?: unknown;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: 'rate_limit_exceeded' },
      { status: 429, headers: BASE_HEADERS },
    );
  }

  let body: SwapRequestBody;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: 'Request body too large' },
        { status: 400, headers: BASE_HEADERS },
      );
    }
    body = JSON.parse(raw) as SwapRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body' },
      { status: 400, headers: BASE_HEADERS },
    );
  }

  if (body.quoteResponse === null || typeof body.quoteResponse !== 'object') {
    return NextResponse.json(
      { error: 'quoteResponse is required' },
      { status: 400, headers: BASE_HEADERS },
    );
  }
  if (typeof body.userPublicKey !== 'string' || !BASE58_RE.test(body.userPublicKey)) {
    return NextResponse.json(
      { error: 'Invalid userPublicKey' },
      { status: 400, headers: BASE_HEADERS },
    );
  }
  if (
    body.feeAccount !== undefined &&
    (typeof body.feeAccount !== 'string' || !BASE58_RE.test(body.feeAccount))
  ) {
    return NextResponse.json(
      { error: 'Invalid feeAccount' },
      { status: 400, headers: BASE_HEADERS },
    );
  }
  if (
    body.platformFeeBps !== undefined &&
    (typeof body.platformFeeBps !== 'number' ||
      body.platformFeeBps < 0 ||
      body.platformFeeBps > 1000)
  ) {
    return NextResponse.json(
      { error: 'Invalid platformFeeBps' },
      { status: 400, headers: BASE_HEADERS },
    );
  }

  // Forward an allowlisted subset only — never echo unknown fields upstream
  const upstreamBody: Record<string, unknown> = {
    quoteResponse: body.quoteResponse,
    userPublicKey: body.userPublicKey,
    wrapAndUnwrapSol: body.wrapAndUnwrapSol === true,
    dynamicComputeUnitLimit: body.dynamicComputeUnitLimit === true,
    prioritizationFeeLamports: body.prioritizationFeeLamports === 'auto' ? 'auto' : undefined,
  };
  if (typeof body.feeAccount === 'string' && BASE58_RE.test(body.feeAccount)) {
    upstreamBody.feeAccount = body.feeAccount;
    if (typeof body.platformFeeBps === 'number') {
      upstreamBody.platformFeeBps = body.platformFeeBps;
    }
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
    return NextResponse.json(data, { headers: BASE_HEADERS });
  } catch {
    clearTimeout(timeoutId);
    return NextResponse.json(
      { error: 'Jupiter swap unavailable' },
      { status: 502, headers: BASE_HEADERS },
    );
  }
}
