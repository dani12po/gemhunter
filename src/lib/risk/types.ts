/**
 * Risk engine types for GEM HUNTER.
 * Re-exports from chain/types for convenience and adds engine-specific types.
 */
export type { RiskFinding, RiskReport, RiskSeverity } from '../chain/types';

import type { RiskSeverity } from '../chain/types';

/** Aggregate severity: returns the highest severity found in a list. */
export function aggregateSeverity(severities: RiskSeverity[]): RiskSeverity {
  const order: RiskSeverity[] = ['critical', 'high', 'medium', 'low', 'info'];
  for (const s of order) {
    if (severities.includes(s)) return s;
  }
  return 'info';
}

/** Risk score 0–100 derived from findings (100 = highest risk). */
export function scoreFromFindings(severities: RiskSeverity[]): number {
  const weights: Record<RiskSeverity, number> = {
    critical: 40,
    high:     20,
    medium:   10,
    low:       3,
    info:      0,
  };
  const raw = severities.reduce((sum, s) => sum + weights[s], 0);
  return Math.min(100, raw);
}
