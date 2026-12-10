/**
 * GET /api/market/liquidity/[address]
 *
 * Returns liquidity snapshot(s) for a Solana pool address.
 * Validates address namespace: EVM addresses get 422 CHAIN_NOT_SUPPORTED.
 *
 * Response: LiquiditySnapshot[] | { status: 'unavailable', warnings: string[] }
 * Cache-Control: s-maxage=30, stale-while-revalidate=60
 *
 * Note: Only a single point-in-time snapshot is returned. Historical
 * liquidity time-series requires a paid indexer (not yet integrated).
 * See getLiquiditySeries() in marketService.ts for details.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getLiquiditySeries } from '@/lib/intelligence/services/marketService';
import { checkRateLimit, getClientIp, rateLimitHeaders } from '@/lib/security/rateLimit';
import { RATE_LIMITS } from '@/lib/security/rateLimits';
import { detectAddressNamespace } from '@/lib/chain/detectAddress';
import { log } from '@/lib/log';

export const runtime = 'nodejs';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,48}(pump)?$/i;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ address: string }> },
) {
  const ip = getClientIp(req);
  const cfg = RATE_LIMITS['market/liquidity'];
  const rl = checkRateLimit('market/liquidity', ip, cfg.max, cfg.windowMs);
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

  try {
    const result = await getLiquiditySeries(resolvedAddress);

    if (result.status === 'error') {
      return NextResponse.json(
        { status: 'unavailable', warnings: result.warnings },
        { status: 200, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    return NextResponse.json(
      { data: result.data, warnings: result.warnings, missingFields: result.missingFields },
      {
        headers: {
          'Cache-Control': 's-maxage=30, stale-while-revalidate=60',
        },
      },
    );
  } catch (err) {
    log.error('[/api/market/liquidity] fetch failed', err);
    return NextResponse.json({ error: 'Failed to fetch liquidity data' }, { status: 503 });
  }
}
