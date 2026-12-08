/**
 * Pure string/BigInt parsing for token supply amounts (SEC-12).
 * No floats anywhere — large supplies keep full precision.
 */

export const U64_MAX = 18446744073709551615n;

export class ParseAmountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ParseAmountError';
  }
}

const DECIMAL_STR_RE = /^\d+(\.\d+)?$/;

/**
 * Parses a plain decimal string ("123.456") into raw base units
 * (integer part * 10^decimals + fractional part), fully in BigInt.
 *
 * Rejects: scientific notation (e/E), negative values, non-digits,
 * multiple decimal points, more fractional digits than `decimals`,
 * and results that exceed the u64 maximum.
 */
export function parseSupplyToBigInt(value: string, decimals: number): bigint {
  if (typeof value !== 'string') throw new ParseAmountError('Value must be a string');
  const trimmed = value.trim();
  if (trimmed === '') throw new ParseAmountError('Value is empty');
  if (/[eE]/.test(trimmed)) throw new ParseAmountError('Scientific notation is not allowed');
  if (trimmed.startsWith('-') || trimmed.startsWith('+'))
    throw new ParseAmountError('Negative or signed values are not allowed');
  if (!DECIMAL_STR_RE.test(trimmed))
    throw new ParseAmountError('Value must be a plain decimal number');
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 9)
    throw new ParseAmountError('Decimals must be an integer between 0 and 9');

  const [intPart, fracPart = ''] = trimmed.split('.');
  if (fracPart.length > decimals)
    throw new ParseAmountError(
      `Value has ${fracPart.length} fractional digits but only ${decimals} decimals are allowed`,
    );

  const intRaw = BigInt(intPart) * 10n ** BigInt(decimals);
  const fracRaw = BigInt(fracPart.padEnd(decimals, '0') || '0');
  const raw = intRaw + fracRaw;

  if (raw > U64_MAX) throw new ParseAmountError('Value exceeds u64 maximum');
  return raw;
}

/**
 * Inverse of parseSupplyToBigInt: renders raw base units as a decimal string
 * with exactly `decimals` fractional digits (trailing zeros kept for
 * lossless round-trips).
 */
export function formatRawSupply(raw: bigint, decimals: number): string {
  const divisor = 10n ** BigInt(decimals);
  const whole = raw / divisor;
  const frac = raw % divisor;
  if (decimals === 0) return whole.toString();
  return `${whole}.${frac.toString().padStart(decimals, '0')}`;
}
