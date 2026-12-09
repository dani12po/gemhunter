/**
 * Provider ROI scoring for GEM HUNTER.
 *
 * Produces a recommendation ('consider' | 'hold' | 'not-needed' | 'unknown')
 * for whether a provider upgrade is worth investigating, based on demand
 * signals and procurement config.
 *
 * IMPORTANT:
 * - A 'consider' recommendation does NOT authorise any spending.
 * - All procurement decisions require explicit owner approval (see
 *   docs/REVENUE_ALLOCATION_FRAMEWORK.md Section 5).
 * - Demand signals are frequently estimated, not measured. The
 *   `dataAvailability` field in every score is set honestly to reflect
 *   the actual accuracy of the underlying data.
 *
 * SAFETY: This module is read-only. It has no side effects on procurement,
 * billing, or provider configuration.
 */

import type { ProviderProcurementConfig } from './procurement';

// ---------------------------------------------------------------------------
// Demand signals
// ---------------------------------------------------------------------------

/**
 * Demand signal snapshot for a single provider.
 *
 * All fields are best-effort. When instrumentation is not in place, populate
 * from defaults and set `source: 'estimated'`. Never set `source: 'measured'`
 * unless the values come from real runtime data.
 */
export interface ProviderDemandSignals {
  /** Best-effort count of requests routed to this provider in the last 24 hours. */
  dailyRequestCount: number;
  /** Failure rate over the last 30-day rolling window. Range: 0–1. */
  failureRate: number;
  /** Fraction of requests where required fields were absent or null. Range: 0–1. */
  missingDataRate: number;
  /** Fraction of requests served from a stale (expired) cache entry. Range: 0–1. */
  staleCacheHitRate: number;
  /**
   * Accuracy level of the signals above.
   * 'measured' = from real instrumentation (circuit breaker stats, structured logs).
   * 'estimated' = derived from heuristics, defaults, or manual observation.
   * Always be honest here — if in doubt, use 'estimated'.
   */
  source: 'estimated' | 'measured';
}

// ---------------------------------------------------------------------------
// ROI score
// ---------------------------------------------------------------------------

export interface ProviderROIScore {
  /** Matches ProviderProcurementConfig.providerId. */
  providerId: string;
  /** Current plan tier (e.g. 'free', 'paid-basic'). */
  currentTier: string;
  /** Monthly cost of the current plan in USD. */
  estimatedMonthlyCostUsd: number;
  /** Quality improvement expected from upgrading. */
  qualityDelta: string;
  /** The demand signals used to produce this score. */
  demandSignals: ProviderDemandSignals;
  /**
   * Whether an upgrade is worth investigating.
   * 'consider'   — upgrade conditions are met; raise for owner review.
   * 'hold'       — provider is performing well; no upgrade needed now.
   * 'not-needed' — provider has zero traffic; no upgrade required yet.
   * 'unknown'    — signals are estimated; score is not reliable enough to act on.
   */
  upgradeRecommendation: 'consider' | 'hold' | 'not-needed' | 'unknown';
  /** Human-readable reasons for the recommendation. */
  upgradeJustification: string[];
  /**
   * Reliability of the score.
   * 'measured'    = all signals came from real instrumentation.
   * 'estimated'   = at least one signal is estimated.
   * 'unavailable' = no signals provided; score is a stub.
   */
  dataAvailability: 'measured' | 'estimated' | 'unavailable';
}

// ---------------------------------------------------------------------------
// Scoring logic
// ---------------------------------------------------------------------------

/**
 * Score a provider for a potential upgrade based on its procurement config
 * and current demand signals.
 *
 * Rule evaluation order:
 * 1. estimated signals → 'unknown' (data not reliable)
 * 2. zero traffic → 'not-needed' (checked before hold — idle != performing well)
 * 3. failureRate > 0.05 AND qualityDelta === 'high' → 'consider'
 * 4. failureRate < 0.02 AND missingDataRate < 0.1 → 'hold'
 * 5. fallback → 'unknown'
 *
 * SAFETY: A 'consider' recommendation is advisory only. No spending occurs.
 */
export function scoreProviderROI(
  config: ProviderProcurementConfig,
  signals: ProviderDemandSignals,
): ProviderROIScore {
  const justification: string[] = [];

  // Honest data availability
  const dataAvailability: ProviderROIScore['dataAvailability'] =
    signals.source === 'measured' ? 'measured' : 'estimated';

  // Rule 1: estimated signals → 'unknown' (we can't reliably score)
  if (signals.source === 'estimated') {
    justification.push(
      'Demand signals are estimated, not measured from instrumentation. ' +
        'Score is unreliable — instrument the provider adapter before acting on this.',
    );
    return {
      providerId: config.providerId,
      currentTier: config.tier,
      estimatedMonthlyCostUsd: config.monthlyCostUsd,
      qualityDelta: config.qualityDelta,
      demandSignals: signals,
      upgradeRecommendation: 'unknown',
      upgradeJustification: justification,
      dataAvailability,
    };
  }

  // Rule 2: not-needed — zero traffic.
  // Checked before the 'hold' rule so that an idle provider is not
  // labelled 'hold' (which implies "actively performing well").
  if (signals.dailyRequestCount === 0 && signals.failureRate === 0) {
    justification.push(
      'No requests routed to this provider in the last 24 hours. ' +
        'No upgrade required until the provider is actively used.',
    );
    return {
      providerId: config.providerId,
      currentTier: config.tier,
      estimatedMonthlyCostUsd: config.monthlyCostUsd,
      qualityDelta: config.qualityDelta,
      demandSignals: signals,
      upgradeRecommendation: 'not-needed',
      upgradeJustification: justification,
      dataAvailability,
    };
  }

  // Rule 3: consider — high failure rate and meaningful quality delta available
  if (signals.failureRate > 0.05 && config.qualityDelta === 'high') {
    justification.push(
      `Failure rate is ${(signals.failureRate * 100).toFixed(1)}% (threshold: 5%). ` +
        'Provider has a known high-quality upgrade available.',
    );
    if (signals.missingDataRate > 0.1) {
      justification.push(
        `Missing data rate is ${(signals.missingDataRate * 100).toFixed(1)}% — upgrade may resolve data gaps.`,
      );
    }
    if (signals.staleCacheHitRate > 0.3) {
      justification.push(
        `Stale cache hit rate is ${(signals.staleCacheHitRate * 100).toFixed(1)}% — provider may be rate-limiting.`,
      );
    }
    return {
      providerId: config.providerId,
      currentTier: config.tier,
      estimatedMonthlyCostUsd: config.monthlyCostUsd,
      qualityDelta: config.qualityDelta,
      demandSignals: signals,
      upgradeRecommendation: 'consider',
      upgradeJustification: justification,
      dataAvailability,
    };
  }

  // Rule 4: hold — provider is performing well
  if (signals.failureRate < 0.02 && signals.missingDataRate < 0.1) {
    justification.push(
      `Failure rate is ${(signals.failureRate * 100).toFixed(1)}% (below 2% threshold). ` +
        `Missing data rate is ${(signals.missingDataRate * 100).toFixed(1)}% (below 10% threshold). ` +
        'Provider is performing adequately; no upgrade needed at this time.',
    );
    return {
      providerId: config.providerId,
      currentTier: config.tier,
      estimatedMonthlyCostUsd: config.monthlyCostUsd,
      qualityDelta: config.qualityDelta,
      demandSignals: signals,
      upgradeRecommendation: 'hold',
      upgradeJustification: justification,
      dataAvailability,
    };
  }

  // Rule 5: fallback — signals are measured but conditions are mixed
  justification.push(
    'Measured signals are available but do not meet the thresholds for a clear ' +
      "'consider' or 'hold' recommendation. Review signals manually.",
  );
  if (signals.failureRate > 0.02) {
    justification.push(
      `Failure rate is ${(signals.failureRate * 100).toFixed(1)}% — above the 'hold' threshold (2%) but below the 'consider' threshold (5%).`,
    );
  }
  if (signals.missingDataRate >= 0.1) {
    justification.push(
      `Missing data rate is ${(signals.missingDataRate * 100).toFixed(1)}% — at or above 10% threshold.`,
    );
  }

  return {
    providerId: config.providerId,
    currentTier: config.tier,
    estimatedMonthlyCostUsd: config.monthlyCostUsd,
    qualityDelta: config.qualityDelta,
    demandSignals: signals,
    upgradeRecommendation: 'unknown',
    upgradeJustification: justification,
    dataAvailability,
  };
}
