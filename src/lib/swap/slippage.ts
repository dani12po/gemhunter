/**
 * Slippage tolerance validation (pure — unit tested).
 *
 * Range: 0.05 % – 50 %. Values above 3 % are flagged with a warning,
 * which the UI renders as a Banner. Presets: 0.1 / 0.5 / 1 / 2 / 5 %.
 */

export const SLIPPAGE_PRESETS = [0.1, 0.5, 1, 2, 5] as const;

export const SLIPPAGE_MIN_PCT = 0.05;
export const SLIPPAGE_MAX_PCT = 50;
export const SLIPPAGE_WARN_PCT = 3;

export interface SlippageValidation {
  /** True when the value is a valid, in-range slippage percentage */
  valid: boolean;
  /** Basis points (percentage × 100), 0 when invalid */
  bps: number;
  /** Percentage value, NaN when invalid */
  pct: number;
  /** True when pct > SLIPPAGE_WARN_PCT (UI shows a warning Banner) */
  warning: boolean;
}

/**
 * Validates a slippage percentage from user input (string) or a preset (number).
 */
export function validateSlippage(value: string | number): SlippageValidation {
  const pct =
    typeof value === 'number'
      ? value
      : parseFloat(value.trim().endsWith('%') ? value.trim().slice(0, -1) : value.trim());

  if (!Number.isFinite(pct) || pct <= 0) {
    return { valid: false, bps: 0, pct: NaN, warning: false };
  }
  if (pct < SLIPPAGE_MIN_PCT || pct > SLIPPAGE_MAX_PCT) {
    return { valid: false, bps: 0, pct, warning: false };
  }
  const bps = Math.round(pct * 100);
  return {
    valid: true,
    bps,
    pct,
    warning: pct > SLIPPAGE_WARN_PCT,
  };
}

/** Formats basis points for display: 50 → "0.5%". */
export function bpsToPctLabel(bps: number): string {
  const pct = bps / 100;
  return `${pct % 1 === 0 ? pct.toFixed(0) : String(pct)}%`;
}
