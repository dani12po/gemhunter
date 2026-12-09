/**
 * GEM HUNTER Provider layer — barrel re-export.
 *
 * Import from '@/lib/providers' to access the provider types, registry,
 * manager, quality engine, and status utilities.
 */

export type {
  ProviderPricingClass,
  ProviderAuthType,
  ProviderStatus,
  ProviderCapabilities,
  ProviderConfig,
  ProviderHealthStatus,
  ProviderAdapter,
} from './types';

export {
  getProvider,
  listProviders,
  getProvidersByCapability,
  estimatedCostClass,
} from './registry';

export {
  registerAdapter,
  getAdapter,
  fetchWithFallback,
  getCircuitState,
  getActiveCircuitIds,
  resetCircuit,
} from './manager';

export type { DataQualityReport } from './quality';
export { checkMarketDataQuality } from './quality';

export { getProviderStatusSummary } from './status';

export { dexscreenerAdapter } from './adapters/dexscreener';
