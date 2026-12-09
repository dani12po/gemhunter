/**
 * Data provenance and provider result types.
 *
 * Every piece of data returned by GEM HUNTER should carry provenance so the
 * UI can show freshness indicators and consumers can decide whether to re-fetch.
 *
 * ADDITIVE: These types are new and do not replace any existing types.
 */

export interface DataProvenance {
  /** Machine-readable provider identifier, e.g. 'dexscreener', 'solana-rpc', 'jupiter'. */
  providerId: string;
  /** Human-readable provider name, e.g. 'DexScreener API'. */
  sourceName: string;
  /** Unix ms timestamp when the data was fetched from the provider. */
  fetchedAt: number;
  /**
   * Unix ms timestamp when the underlying event was observed on-chain or by the
   * provider. May differ from fetchedAt when data is polled.
   */
  observedAt?: number;
  /** Number of milliseconds after fetchedAt before this data is considered stale. */
  staleAfterMs: number;
  /** Computed freshness state relative to now. */
  freshness: 'fresh' | 'stale' | 'unknown';
  /**
   * Provider's confidence in the data accuracy.
   * 'high'    = authoritative on-chain source or audited API.
   * 'medium'  = third-party API with known accuracy limitations.
   * 'low'     = derived/estimated/incomplete data.
   * 'unknown' = confidence not determinable.
   */
  confidence: 'high' | 'medium' | 'low' | 'unknown';
  /**
   * Data license class relevant to display/redistribution.
   * 'public'             = publicly accessible, no commercial restriction stated.
   * 'commercial-display' = licensed for commercial display (e.g. paid tier).
   * 'internal-only'      = must not be shown to end users.
   * 'unknown'            = license terms not determined.
   */
  licenseClass?: 'public' | 'commercial-display' | 'internal-only' | 'unknown';
}

/**
 * Generic wrapper returned by every provider adapter.
 * Consumers should inspect `status` before using `data`.
 */
export interface ProviderResult<T> {
  /** The normalized data payload, or null when unavailable. */
  data: T | null;
  /** One entry per data source consulted. */
  provenance: DataProvenance[];
  /** Non-fatal warnings the consumer should surface (e.g. partial data). */
  warnings: string[];
  /** Fields that could not be populated — 'unknown' stays unknown. */
  missingFields: string[];
  /**
   * 'ok'          = data is complete and fresh.
   * 'partial'     = data returned but some fields are missing.
   * 'unavailable' = provider is unreachable; cached data may be returned.
   * 'error'       = unrecoverable failure; data is null.
   */
  status: 'ok' | 'partial' | 'unavailable' | 'error';
}

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

/** Returns true if the provenance record indicates stale data right now. */
export function isStale(p: DataProvenance): boolean {
  return Date.now() - p.fetchedAt > p.staleAfterMs;
}

/**
 * Compute the freshness field for a provenance record.
 * Pass an Omit<DataProvenance, 'freshness'> to avoid circular dependency on the
 * field being computed.
 */
export function computeFreshness(
  p: Omit<DataProvenance, 'freshness'>,
): DataProvenance['freshness'] {
  if (p.fetchedAt === 0) return 'unknown';
  return Date.now() - p.fetchedAt > p.staleAfterMs ? 'stale' : 'fresh';
}

/**
 * Build a DataProvenance record, automatically computing freshness.
 * Convenience factory used by provider adapters.
 */
export function makeProvenance(
  partial: Omit<DataProvenance, 'freshness'>,
): DataProvenance {
  return { ...partial, freshness: computeFreshness(partial) };
}
