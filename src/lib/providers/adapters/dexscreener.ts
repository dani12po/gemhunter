/**
 * DexScreener provider adapter.
 *
 * Wraps the existing fetchPairsBatchWithProvenance function from
 * src/lib/market/dexscreener.ts. Does NOT duplicate fetch logic.
 *
 * Config:
 * - pricingClass: 'free-public' (no API key required)
 * - authType: 'none'
 * - rateLimit: 300 req/min (DexScreener public limit)
 * - timeoutMs: 8000
 * - staleAfterMs: 60000
 */

import {
  fetchPairsBatchWithProvenance,
} from '../../market/dexscreener';
import type { ProviderAdapter, ProviderConfig, ProviderHealthStatus } from '../types';
import type { NormalizedMarketSnapshot } from '../../domain/market';
import type { ProviderResult } from '../../domain/provenance';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const DEXSCREENER_ADAPTER_CONFIG: ProviderConfig = {
  id: 'dexscreener',
  displayName: 'DexScreener API',
  domains: ['market', 'token'],
  chainCoverage: ['solana', 'evm', 'sui', 'ton'],
  capabilities: {
    marketData: true,
    tokenMetadata: true,
    pairDiscovery: true,
    onChainRisk: false,
    swapRouting: false,
    portfolioData: false,
    newsData: false,
  },
  pricingClass: 'free-public',
  authType: 'none',
  rateLimit: { requestsPerMinute: 300 },
  timeoutMs: 8_000,
  defaultStaleAfterMs: 60_000,
  licenseClass: 'public',
  docsUrl: 'https://docs.dexscreener.com',
  termsUrl: 'https://dexscreener.com/terms',
};

// A well-known Solana token (USDC) used for health checks
const HEALTH_CHECK_ADDRESS = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

// ---------------------------------------------------------------------------
// Adapter implementation
// ---------------------------------------------------------------------------

export interface DexScreenerInput {
  addresses: string[];
}

export const dexscreenerAdapter: ProviderAdapter<DexScreenerInput, NormalizedMarketSnapshot[]> = {
  config: DEXSCREENER_ADAPTER_CONFIG,

  async healthCheck(): Promise<ProviderHealthStatus> {
    const lastCheckedAt = Date.now();
    try {
      const result = await fetchPairsBatchWithProvenance([HEALTH_CHECK_ADDRESS]);
      if (result.status === 'error') {
        return {
          providerId: 'dexscreener',
          status: 'down',
          lastCheckedAt,
          errorMessage: result.warnings[0] ?? 'Unknown error',
          estimatedCostClass: 'free',
        };
      }
      return {
        providerId: 'dexscreener',
        status: result.status === 'ok' || result.status === 'partial' ? 'healthy' : 'degraded',
        lastCheckedAt,
        lastSuccessAt: lastCheckedAt,
        estimatedCostClass: 'free',
      };
    } catch (err) {
      return {
        providerId: 'dexscreener',
        status: 'down',
        lastCheckedAt,
        errorMessage: err instanceof Error ? err.message : String(err),
        estimatedCostClass: 'free',
      };
    }
  },

  async fetch(
    input: DexScreenerInput,
    _signal?: AbortSignal,
  ): Promise<ProviderResult<NormalizedMarketSnapshot[]>> {
    // Delegate entirely to the existing provenance-aware function.
    // The underlying function already handles caching, circuit breaker,
    // and retry internally.
    return fetchPairsBatchWithProvenance(input.addresses);
  },
};
