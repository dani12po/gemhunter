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
