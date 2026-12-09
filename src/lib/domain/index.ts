/**
 * GEM HUNTER Domain — barrel re-export.
 *
 * Import from '@/lib/domain' to access the shared data contracts used by
 * the Intelligence Engine, provider adapters, and all access layer consumers
 * (Web, REST API, MCP).
 */

export type {
  DataProvenance,
  ProviderResult,
} from './provenance';

export { isStale, computeFreshness, makeProvenance } from './provenance';

export type {
  ChainNamespace,
  ChainQualifiedAddress,
} from './identity';

export { toChainQualifiedAddress, formatAssetId, parseAssetId } from './identity';

export type {
  NormalizedToken,
  NormalizedMarketSnapshot,
} from './market';
