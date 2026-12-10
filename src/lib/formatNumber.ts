/**
 * Number formatting utilities used by AnimatedNumber and other components.
 */

/**
 * Default number formatter for AnimatedNumber.
 * Abbreviates large numbers with K/M/B suffixes.
 * Returns '0' for non-finite values.
 */
export function formatNumber(v: number): string {
  if (!isFinite(v)) return '0';
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${(v / 1_000).toFixed(2)}K`;
  return v.toLocaleString(undefined, { maximumFractionDigits: 4 });
}
