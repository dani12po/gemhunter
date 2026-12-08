/**
 * Parse a user-typed token amount into raw base units, BigInt-only.
 * Reuses the supply parser's strict rules: u64 bound, no scientific
 * notation, no floats (T5 — replaces `Math.floor(x * 10**d)`).
 */

import { parseSupplyToBigInt, formatRawSupply, U64_MAX, ParseAmountError } from './parseSupply';

export { U64_MAX, ParseAmountError };

export function parseAmountToBigInt(value: string, decimals: number): bigint {
  return parseSupplyToBigInt(value, decimals);
}

export function formatRawAmount(raw: bigint, decimals: number): string {
  return formatRawSupply(raw, decimals);
}

/** Percentage of a raw amount, rounded down, purely in BigInt. */
export function rawPercent(amount: bigint, percent: number): bigint {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) return 0n;
  return (amount * BigInt(Math.trunc(percent))) / 100n;
}
