/**
 * Data Quality Engine for GEM HUNTER.
 *
 * Checks market data snapshots for validity, freshness, missing fields,
 * and implausible outlier values. Returns a DataQualityReport with
 * human-readable reasons — no single mystery confidence number.
 *
 * All checks are pure functions so they are easy to unit test.
 */

import type { NormalizedMarketSnapshot } from '../domain/market';
import type { DataProvenance } from '../domain/provenance';

// ---------------------------------------------------------------------------
// Output types
// ---------------------------------------------------------------------------

export interface DataQualityReport {
  /** Whether the snapshot passes all critical checks. */
  isValid: boolean;
  /** Freshness relative to the provenance staleAfterMs threshold. */
  freshness: 'fresh' | 'stale' | 'unknown';
  /** Required fields that are absent or invalid. */
  missingCriticalFields: string[];
  /** Non-fatal issues the UI should surface. */
  warnings: string[];
  /** Overall confidence level. */
  confidence: 'high' | 'medium' | 'low' | 'unknown';
  /** Human-readable reasons behind the confidence level. */
  confidenceFactors: string[];
  /** Detected implausible values, e.g. 'priceUsd is 0 or negative'. */
  outliers: string[];
}

// ---------------------------------------------------------------------------
// Critical fields that must be present for a snapshot to be considered valid
// ---------------------------------------------------------------------------

const CRITICAL_FIELDS: Array<keyof NormalizedMarketSnapshot> = [
  'priceUsd',
  'liquidity24hUsd',
  'pairAddress',
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseDecimal(value: string | undefined): number | null {
  if (value == null || value === '') return null;
  const n = parseFloat(value);
  return isNaN(n) ? null : n;
}

// ---------------------------------------------------------------------------
// Main check function
// ---------------------------------------------------------------------------

/**
 * Evaluate the quality of a single NormalizedMarketSnapshot against its
 * provenance metadata.
 *
 * @param snapshot - The market snapshot to evaluate.
 * @param provenance - The provenance record attached to this snapshot.
 */
export function checkMarketDataQuality(
  snapshot: NormalizedMarketSnapshot,
  provenance: DataProvenance,
): DataQualityReport {
  const missingCriticalFields: string[] = [];
  const warnings: string[] = [];
  const confidenceFactors: string[] = [];
  const outliers: string[] = [];

  // ── 1. Schema validity: required fields ───────────────────────────────────

  for (const field of CRITICAL_FIELDS) {
    const value = snapshot[field];
    if (value == null || value === '' || value === undefined) {
      missingCriticalFields.push(field as string);
    }
  }

  // assetId must be a non-null object
  if (!snapshot.assetId || typeof snapshot.assetId !== 'object') {
    missingCriticalFields.push('assetId');
  }

  const isValid = missingCriticalFields.length === 0;

  if (!isValid) {
    confidenceFactors.push(
      `Missing critical fields: ${missingCriticalFields.join(', ')}`,
    );
  }

  // ── 2. Freshness ──────────────────────────────────────────────────────────

  let freshness: DataQualityReport['freshness'] = 'unknown';
  let ageMs = 0;

  if (!provenance || provenance.fetchedAt === 0) {
    freshness = 'unknown';
    confidenceFactors.push('Provenance fetchedAt is 0 — freshness unknown');
  } else {
    ageMs = Date.now() - provenance.fetchedAt;
    const staleAfterMs = provenance.staleAfterMs ?? 60_000;

    if (ageMs <= staleAfterMs) {
      freshness = 'fresh';
    } else {
      freshness = 'stale';
      const staleBy = Math.round(ageMs / 1000);
      confidenceFactors.push(`Data is stale by ${staleBy}s (threshold ${staleAfterMs / 1000}s)`);
    }
  }

  // ── 3. Outlier detection ──────────────────────────────────────────────────

  const priceUsd = parseDecimal(snapshot.priceUsd);
  const liquidity = parseDecimal(snapshot.liquidity24hUsd);
  const volume24h = parseDecimal(snapshot.volume24hUsd);

  if (priceUsd !== null && priceUsd <= 0) {
    outliers.push('priceUsd is 0 or negative');
    confidenceFactors.push('priceUsd is 0 or negative — implausible');
  }

  if (liquidity !== null && liquidity < 0) {
    outliers.push('liquidity24hUsd is negative');
    confidenceFactors.push('liquidity24hUsd is negative — implausible');
  }

  if (volume24h !== null && volume24h < 0) {
    outliers.push('volume24hUsd is negative');
    confidenceFactors.push('volume24hUsd is negative — implausible');
  }

  // txCount24h sanity check
  if (typeof snapshot.txCount24h === 'number' && snapshot.txCount24h < 0) {
    outliers.push('txCount24h is negative');
    warnings.push('txCount24h is negative — data may be corrupted');
  }

  // ── 4. Confidence determination ───────────────────────────────────────────
  // Rules (in priority order):
  // - 'unknown' if freshness is unknown AND no valid price
  // - 'low' if stale > 2× staleAfterMs, OR missing fields, OR outliers present
  // - 'medium' if stale ≤ 2× staleAfterMs
  // - 'high' if fresh AND no missing fields AND no outliers

  let confidence: DataQualityReport['confidence'];

  const staleAfterMs = provenance?.staleAfterMs ?? 60_000;
  const isStaleMoreThan2x = freshness === 'stale' && ageMs > staleAfterMs * 2;

  if (freshness === 'unknown' && !isValid) {
    confidence = 'unknown';
    confidenceFactors.push('Cannot determine confidence — freshness and validity both unknown');
  } else if (!isValid || isStaleMoreThan2x || outliers.length > 0) {
    confidence = 'low';
  } else if (freshness === 'stale') {
    confidence = 'medium';
    if (!confidenceFactors.some((f) => f.includes('stale'))) {
      confidenceFactors.push('Data is stale but within 2× threshold');
    }
  } else {
    // fresh + valid + no outliers
    confidence = 'high';
  }

  // ── 5. Non-fatal warnings ─────────────────────────────────────────────────

  if (!snapshot.marketCapUsd) {
    warnings.push('marketCapUsd is unavailable');
  }

  if (snapshot.pairAddress === '' || snapshot.pairAddress == null) {
    warnings.push('pairAddress is empty');
  }

  if (snapshot.dexId === '' || snapshot.dexId == null) {
    warnings.push('dexId is empty');
  }

  return {
    isValid,
    freshness,
    missingCriticalFields,
    warnings,
    confidence,
    confidenceFactors,
    outliers,
  };
}
