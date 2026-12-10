/**
 * GET /api/market/history/[address]?tf=1h&limit=200
 *
 * Returns OHLCV price series for a Solana pool address.
 * Validates address namespace: EVM addresses get 422 CHAIN_NOT_SUPPORTED.
 *
 * Response: PriceSeries | { status: 'unavailable', warnings: string[] }
 * Cache-Control: s-maxage=30, stale-while-revalidate=60
 */

import { NextRequest, NextResponse } from 'next/server';
import { getPriceSeries } from '@/lib/intelligence/services/marketService';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/security/rateLimit';
import { RATE_LIMITS } from '@/lib/security/rateLimits';
import { detectAddressNamespace } from '@/lib/chain/detectAddress';
import { log } from '@/lib/log';
import type { Timeframe } from '@/lib/domain/market';

export const runtime = 'nodejs';

const VALID_TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1h', '4h', '1d'];
const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,48}(pump)?$/i;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ address: string }> },
) {
  const ip = getClientIp(req);
  const cfg = RATE_LIMITS['market/history'];
  const rl = checkRateLimit('market/history', ip, cfg.max, cfg.windowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(rl, cfg.max) },
    );
  }

  const { address } = await context.params;
  const resolvedAddress = (address ?? '').trim();

  // Namespace check — reject EVM addresses
  const namespace = detectAddressNamespace(resolvedAddress);
  if (namespace === 'evm') {
    return NextResponse.json(
      {
        error: {
          code: 'CHAIN_NOT_SUPPORTED',
          message: 'EVM addresses are not supported. This endpoint requires a Solana pool address.',
        },
      },
      { status: 422 },
    );
  }

  if (!SOLANA_ADDRESS_RE.test(resolvedAddress)) {
    return NextResponse.json(
      { error: 'Invalid Solana address format' },
      { status: 400 },
    );
  }

  // Parse and validate query params
  const tf = (req.nextUrl.searchParams.get('tf') ?? '1h') as Timeframe;
  if (!VALID_TIMEFRAMES.includes(tf)) {
    return NextResponse.json(
      { error: `Invalid timeframe. Must be one of: ${VALID_TIMEFRAMES.join(', ')}` },
      { status: 400 },
    );
  }

  const rawLimit = req.nextUrl.searchParams.get('limit');
  const limit = rawLimit ? Math.min(Math.max(1, parseInt(rawLimit, 10)), 1000) : 200;

  try {
    const result = await getPriceSeries(resolvedAddress, tf, limit);

    if (result.status === 'unavailable' || result.status === 'error') {
      return NextResponse.json(
        { status: 'unavailable', warnings: result.warnings },
        {
          status: 200,
          headers: { 'Cache-Control': 'no-store' },
        },
      );
    }

    return NextResponse.json(result.data, {
      headers: {
        'Cache-Control': 's-maxage=30, stale-while-revalidate=60',
      },
    });
  } catch (err) {
    log.error('[/api/market/history] fetch failed', err);
    return NextResponse.json({ error: 'Failed to fetch price series' }, { status: 503 });
  }
}
