/**
 * Provider interface types for GEM HUNTER.
 *
 * Every data provider adapter must conform to ProviderAdapter<TInput, TOutput>.
 * The registry holds ProviderConfig for each provider. The manager uses
 * ProviderHealthStatus to track circuit breaker state.
 *
 * ZERO-COST-FIRST: providers with pricingClass='paid' must never be required
 * for the app to boot. Only 'free-public' and 'free-with-key' providers are
 * mandatory in the default configuration.
 */

import type { DataProvenance, ProviderResult } from '../domain/provenance';

// ---------------------------------------------------------------------------
// Classification enums
// ---------------------------------------------------------------------------

export type ProviderPricingClass = 'free-public' | 'free-with-key' | 'paid' | 'unknown';
export type ProviderAuthType = 'none' | 'optional-key' | 'required-key';
export type ProviderStatus = 'healthy' | 'degraded' | 'down' | 'unknown';

// ---------------------------------------------------------------------------
// Capabilities
// ---------------------------------------------------------------------------

export interface ProviderCapabilities {
  marketData: boolean;
  tokenMetadata: boolean;
  pairDiscovery: boolean;
  onChainRisk: boolean;
  swapRouting: boolean;
  portfolioData: boolean;
  newsData: boolean;
}

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

export interface ProviderConfig {
  id: string;
  displayName: string;
  /** Broad domain grouping, e.g. ['market', 'token'] */
  domains: string[];
  /** Chain identifiers this provider covers, e.g. ['solana', 'evm'] */
  chainCoverage: string[];
  capabilities: ProviderCapabilities;
  pricingClass: ProviderPricingClass;
  authType: ProviderAuthType;
  rateLimit?: { requestsPerMinute: number; requestsPerDay?: number };
  timeoutMs: number;
  defaultStaleAfterMs: number;
  licenseClass: DataProvenance['licenseClass'];
  docsUrl?: string;
  termsUrl?: string;
}

// ---------------------------------------------------------------------------
// Health status
// ---------------------------------------------------------------------------

export interface ProviderHealthStatus {
  providerId: string;
  status: ProviderStatus;
  lastCheckedAt: number;
  lastSuccessAt?: number;
  errorMessage?: string;
  estimatedCostClass: 'free' | 'low' | 'medium' | 'high' | 'unknown';
}

// ---------------------------------------------------------------------------
// Adapter contract
// ---------------------------------------------------------------------------

export interface ProviderAdapter<TInput, TOutput> {
  config: ProviderConfig;
  healthCheck(): Promise<ProviderHealthStatus>;
  fetch(input: TInput, signal?: AbortSignal): Promise<ProviderResult<TOutput>>;
}
