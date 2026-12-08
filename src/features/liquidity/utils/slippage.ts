/**
 * Pure slippage helpers (T4). Both functions are unit-tested.
 */

const BPS_DENOMINATOR = 10_000n;

/** Minimum acceptable output after slippage of `basisPoints` (0–10000). */
export function applySlippage(amount: bigint, basisPoints: number): bigint {
  if (!Number.isFinite(basisPoints) || basisPoints < 0 || basisPoints > 10_000) {
    throw new RangeError('basisPoints must be between 0 and 10000');
  }
  return (amount * (BPS_DENOMINATOR - BigInt(Math.trunc(basisPoints)))) / BPS_DENOMINATOR;
}

/** Human-readable slippage percentage, e.g. 150 bps → "1.5%". */
export function slippagePct(basisPoints: number): string {
  if (!Number.isFinite(basisPoints) || basisPoints < 0 || basisPoints > 10_000) {
    throw new RangeError('basisPoints must be between 0 and 10000');
  }
  const whole = Math.trunc(basisPoints) / 100;
  return `${whole.toFixed(2).replace(/\.?0+$/, '')}%`;
}
