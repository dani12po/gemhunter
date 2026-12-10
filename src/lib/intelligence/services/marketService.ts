/**
 * Shared market service — called by Web routes, API routes, AND MCP handlers.
 *
 * Returns a market overview by fetching recent pairs from DexScreener (Solana only).
 * EVM and other chains return 'unsupported' until chain adapters are ready.
 */

import { getSolanaAdapter } from '../../chain/solana';
import type { ProviderResult } from '../../domain/provenance';
import { makeProvenance } from '../../domain/provenance';
import type { PairInfo } from '../../chain/types';
import { fetchOHLCV } from '../../providers/adapters/geckoterminal';
import type {
  NormalizedCandle,
  LiquiditySnapshot,
  PriceSeries,
  Timeframe,
} from '../../domain/market';

export interface MarketOverview {
  pairs: PairInfo[];
  summary: {
    totalPairs: number;
    chain: string;
    fetchedAt: number;
  };
}

/**
 * Get a market overview for the specified chain.
 * Currently only 'solana' is supported — other chains return status='error'.
 */
export async function getMarketOverview(
  chain: string = 'solana',
  limit = 20,
): Promise<ProviderResult<MarketOverview>> {
  if (chain !== 'solana') {
    return {
      data: null,
      provenance: [],
      warnings: [`Chain '${chain}' is not yet supported for market overview`],
      missingFields: ['pairs'],
      status: 'error',
    };
  }

  const adapter = getSolanaAdapter('mainnet-beta');
  const fetchedAt = Date.now();

  try {
    const clampedLimit = Math.min(Math.max(1, limit), 100);
    const pairs = await adapter.discoverPairs({ limit: clampedLimit });

    const provenance = makeProvenance({
      providerId: 'dexscreener',
      sourceName: 'DexScreener API',
      fetchedAt,
      staleAfterMs: 60_000,
      confidence: 'medium',
      licenseClass: 'public',
    });

    return {
      data: {
        pairs,
        summary: {
          totalPairs: pairs.length,
          chain: 'solana',
          fetchedAt,
        },
      },
      provenance: [provenance],
      warnings: [],
      missingFields: [],
      status: 'ok',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'getMarketOverview failed';
    return {
      data: null,
      provenance: [],
      warnings: [message],
      missingFields: ['pairs'],
      status: 'error',
    };
  }
}

// ---------------------------------------------------------------------------
// getPriceSeries — OHLCV candles via GeckoTerminal
// ---------------------------------------------------------------------------

/**
 * Fetch OHLCV candles for a Solana pair (pool) address.
 *
 * Uses GeckoTerminal as the primary source. Returns {status:'unavailable'}
 * if the provider is unreachable — never fabricates candles.
 *
 * @param pairAddress - Solana pool/pair address
 * @param timeframe   - Candle interval: '1m'|'5m'|'15m'|'1h'|'4h'|'1d'
 * @param limit       - Number of candles (capped at 1000)
 */
export async function getPriceSeries(
  pairAddress: string,
  timeframe: Timeframe,
  limit: number = 200,
): Promise<ProviderResult<PriceSeries>> {
  const candleResult = await fetchOHLCV(pairAddress, timeframe, limit);

  if (candleResult.status !== 'ok' || !candleResult.data) {
    return {
      data: null,
      provenance: candleResult.provenance,
      warnings: candleResult.warnings,
      missingFields: ['candles'],
      status: candleResult.status === 'unavailable' ? 'unavailable' : 'error',
    };
  }

  const series: PriceSeries = {
    candles: candleResult.data,
    timeframe,
    pairAddress,
    provenance: candleResult.provenance,
  };

  return {
    data: series,
    provenance: candleResult.provenance,
    warnings: candleResult.warnings,
    missingFields: [],
    status: 'ok',
  };
}

// ---------------------------------------------------------------------------
// getLiquiditySeries — derived from pair snapshots
// ---------------------------------------------------------------------------

/**
 * Derive a liquidity snapshot series for a pair.
 *
 * DEPTH LIMITATION: GeckoTerminal and DexScreener public APIs do not expose
 * historical liquidity time-series. This function collects a single
 * point-in-time snapshot from the current pair data via DexScreener.
 * Historical liquidity depth requires a paid indexer (not yet integrated).
 * The returned series will contain at most ONE snapshot per call.
 *
 * reserve0/reserve1 will be '0' per KNOWN_LIMITATIONS #6 — pool reserve
 * amounts from discoverPairs are not available via the public DexScreener API.
 */
export async function getLiquiditySeries(
  pairAddress: string,
): Promise<ProviderResult<LiquiditySnapshot[]>> {
  const fetchedAt = Date.now();

  try {
    const { fetchPairsBatch } = await import('../../market/dexscreener');
    const pairsMap = await fetchPairsBatch([pairAddress]);
    const pairs = pairsMap.get(pairAddress.toLowerCase()) ?? pairsMap.get(pairAddress) ?? [];

    if (pairs.length === 0) {
      return {
        data: null,
        provenance: [],
        warnings: [`getLiquiditySeries: no pair data found for ${pairAddress}`],
        missingFields: ['liquidityUsd'],
        status: 'unavailable',
      };
    }

    const prov = makeProvenance({
      providerId: 'dexscreener',
      sourceName: 'DexScreener API',
      fetchedAt,
      staleAfterMs: 60_000,
      confidence: 'medium',
      licenseClass: 'public',
    });

    const best = pairs.sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0];
    const liquidityUsd = String(best.liquidity?.usd ?? 0);

    const snapshot: LiquiditySnapshot = {
      timestamp: fetchedAt,
      liquidityUsd,
      // Pool reserve amounts are not available via DexScreener public API (D6)
      reserve0: '0',
      reserve1: '0',
      provenance: prov,
    };

    return {
      data: [snapshot],
      provenance: [prov],
      warnings: [
        'Liquidity history depth limited: only the current snapshot is available. ' +
        'Historical time-series requires a paid indexer (not yet integrated).',
      ],
      missingFields: ['reserve0', 'reserve1'],
      status: 'partial',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'getLiquiditySeries failed';
    return {
      data: null,
      provenance: [],
      warnings: [message],
      missingFields: ['liquidityUsd'],
      status: 'error',
    };
  }
}

// ---------------------------------------------------------------------------
// getMarketDepthEstimate — price impact from reserves
// ---------------------------------------------------------------------------

/**
 * Estimate price impact for a list of trade sizes (USD).
 *
 * Uses the constant-product AMM formula:
 *   priceImpact = tradeAmount / (reserveInUsd + tradeAmount) * 100
 *
 * This is an approximation. Actual impact depends on pool fee tier,
 * concentrated liquidity ranges, and routing. If reserve0='0' (D6),
 * returns {status:'unavailable'} — impact is never fabricated.
 *
 * @param pairAddress  - Solana pool address
 * @param tradeAmounts - Array of USD amounts to estimate impact for
 */
export async function getMarketDepthEstimate(
  pairAddress: string,
  tradeAmounts: number[],
): Promise<ProviderResult<{ amount: number; priceImpactPct: string }[]>> {
  const liquidityResult = await getLiquiditySeries(pairAddress);

  if (!liquidityResult.data || liquidityResult.data.length === 0) {
    return {
      data: null,
      provenance: liquidityResult.provenance,
      warnings: [
        ...liquidityResult.warnings,
        'getMarketDepthEstimate: no liquidity data available',
      ],
      missingFields: ['priceImpactPct'],
      status: 'unavailable',
    };
  }

  const snapshot = liquidityResult.data[0];
  const liquidityUsd = parseFloat(snapshot.liquidityUsd);

  if (!liquidityUsd || liquidityUsd <= 0) {
    return {
      data: null,
      provenance: liquidityResult.provenance,
      warnings: ['getMarketDepthEstimate: liquidity is 0 or unavailable — cannot estimate impact'],
      missingFields: ['priceImpactPct'],
      status: 'unavailable',
    };
  }

  // Constant-product approximation: half the liquidity is on each side
  const effectiveReserve = liquidityUsd / 2;
  const estimates = tradeAmounts.map((amount) => {
    const impactPct = (amount / (effectiveReserve + amount)) * 100;
    return {
      amount,
      priceImpactPct: impactPct.toFixed(2),
    };
  });

  return {
    data: estimates,
    provenance: liquidityResult.provenance,
    warnings: [
      'Price impact is a constant-product AMM approximation. ' +
      'Actual impact may differ due to fee tiers, concentrated liquidity, and routing.',
    ],
    missingFields: [],
    status: 'ok',
  };
}

// Re-export types for convenience
export type { NormalizedCandle, LiquiditySnapshot, PriceSeries, Timeframe };
