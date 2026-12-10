/**
 * src/lib/terminal/holders.ts
 *
 * Holder concentration math — basis-point integer arithmetic only.
 *
 * The RPC only exposes the ~20 largest token accounts; this is NOT a full
 * holder list and every consumer must label it as such.
 *
 * All share math uses BigInt basis points (amount * 10_000n / supply) so
 * there is no floating-point drift until the final display division.
 */

export interface HolderAccount {
  /** Account address (owner or token account). */
  address: string;
  /** Raw uiAmount string from getTokenLargestAccounts (already decimal-adjusted, integer-safe). */
  amount: string;
  /** Share of supply in basis points (integer). */
  shareBps: bigint;
}

export interface HolderConcentration {
  /** Top-N share in basis points (integer, 1 bp = 0.01%). */
  top10ShareBps: bigint;
  /** Top-N share as a percentage with 2 decimals (e.g. 12.34). */
  top10SharePercent: number;
  accounts: HolderAccount[];
  /** True when the underlying list is partial (RPC largest-accounts only). */
  partial: true;
}

/**
 * Compute per-account and top-10 concentration shares.
 *
 * @param accounts raw largest-accounts entries { address, amount } (amount = integer string, decimal-adjusted)
 * @param supply   mint supply as a decimal-adjusted integer string (same units as amount)
 */
export function computeConcentration(
  accounts: ReadonlyArray<{ address: string; amount: string }>,
  supply: string,
): HolderConcentration {
  const supplyInt = BigInt(supply);
  if (supplyInt <= 0n) {
    return {
      top10ShareBps: 0n,
      top10SharePercent: 0,
      accounts: [],
      partial: true,
    };
  }

  const top10 = accounts.slice(0, 10);
  let sum = 0n;
  const computed: HolderAccount[] = top10.map((acc) => {
    const amountInt = BigInt(acc.amount);
    // basis points: amount * 10000 / supply — integer division, no float drift
    const shareBps = (amountInt * 10_000n) / supplyInt;
    sum += amountInt;
    return { address: acc.address, amount: acc.amount, shareBps };
  });

  const top10ShareBps = (sum * 10_000n) / supplyInt;
  const top10SharePercent = Number(top10ShareBps) / 100;

  return { top10ShareBps, top10SharePercent, accounts: computed, partial: true };
}

/** Format a bps share as a display percentage, e.g. 1234n → "12.34%". */
export function bpsToPercentString(bps: bigint): string {
  const whole = bps / 100n;
  const frac = bps % 100n;
  return `${whole.toString()}.${frac.toString().padStart(2, '0')}%`;
}
