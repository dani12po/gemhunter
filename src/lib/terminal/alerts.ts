/**
 * src/lib/terminal/alerts.ts
 *
 * Client-side threshold alert evaluator for the Watchlist panel.
 *
 * Alerts are evaluated ONLY while the terminal tab is open — there is no
 * background worker (KNOWN_LIMITATIONS #30). The panel footer must say:
 * "Alerts active while this tab is open".
 *
 * Pure functions — no React, no DOM, fully testable.
 */

// ── Alert rule schema ────────────────────────────────────────────────────────

export type AlertMetric = 'price' | 'liquidity' | 'volume24h';

export interface ThresholdAlertRule {
  /** Token mint address this rule applies to. */
  address: string;
  metric: AlertMetric;
  /** Comparison direction. */
  direction: 'above' | 'below';
  /** Threshold in the metric's own unit (price in USD, liquidity/volume in USD). */
  threshold: number;
}

export interface ThresholdAlert {
  rule: ThresholdAlertRule;
  /** Observed value that triggered the alert. */
  observedValue: number;
  triggeredAt: number;
  message: string;
}

/** Per-metric observed snapshot for one token. */
export interface MetricSnapshot {
  address: string;
  price: number;
  liquidity: number;
  volume24h: number;
}

function metricValue(snapshot: MetricSnapshot, metric: AlertMetric): number {
  switch (metric) {
    case 'price':
      return snapshot.price;
    case 'liquidity':
      return snapshot.liquidity;
    case 'volume24h':
      return snapshot.volume24h;
  }
}

/**
 * Evaluate a single rule against a snapshot.
 * Returns an alert object when the threshold is breached, else null.
 */
export function evaluateThresholdAlert(
  rule: ThresholdAlertRule,
  snapshot: MetricSnapshot,
  now: number = Date.now(),
): ThresholdAlert | null {
  if (rule.address !== snapshot.address) return null;

  const observed = metricValue(snapshot, rule.metric);
  if (!Number.isFinite(observed) || !Number.isFinite(rule.threshold)) return null;

  const breached =
    rule.direction === 'above' ? observed > rule.threshold : observed < rule.threshold;
  if (!breached) return null;

  return {
    rule,
    observedValue: observed,
    triggeredAt: now,
    message: `${rule.address} ${rule.metric} ${rule.direction} ${rule.threshold} (observed ${observed})`,
  };
}

/**
 * Evaluate all rules for a set of snapshots (one per token).
 * Skips re-triggering rules already in the fired set (key = address|metric|direction|threshold).
 */
export function evaluateAllAlerts(
  rules: ThresholdAlertRule[],
  snapshots: MetricSnapshot[],
  now: number = Date.now(),
): ThresholdAlert[] {
  const byAddress = new Map(snapshots.map((s) => [s.address, s]));
  const fired: ThresholdAlert[] = [];
  for (const rule of rules) {
    const snapshot = byAddress.get(rule.address);
    if (!snapshot) continue;
    const alert = evaluateThresholdAlert(rule, snapshot, now);
    if (alert) fired.push(alert);
  }
  return fired;
}

export function alertKey(rule: ThresholdAlertRule): string {
  return `${rule.address}|${rule.metric}|${rule.direction}|${rule.threshold}`;
}
