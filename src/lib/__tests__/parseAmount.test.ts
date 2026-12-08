import { describe, it, expect } from 'vitest';
import { parseAmountToBigInt, formatRawAmount, rawPercent } from '../token/parseAmount';

describe('parseAmountToBigInt (burn LP raw amounts)', () => {
  it('converts long decimal amounts without float loss', () => {
    expect(parseAmountToBigInt('0.000001', 6)).toBe(1n);
    expect(parseAmountToBigInt('123.456789', 9)).toBe(123_456_789_000n);
    expect(parseAmountToBigInt('9999999.999999999', 9)).toBe(9_999_999_999_999_999n);
  });

  it('keeps full precision where float math would fail', () => {
    // Float: 9999999.999999999 * 1e9 === 10000000000000000 (wrong)
    expect(parseAmountToBigInt('9999999.999999999', 9)).not.toBe(10_000_000_000_000_000n);
    // Float: 0.1 * 1e9 === 100000000.00000001 (wrong)
    expect(parseAmountToBigInt('0.1', 9)).toBe(100_000_000n);
  });

  it('rejects invalid burn inputs', () => {
    expect(() => parseAmountToBigInt('-1', 6)).toThrow();
    expect(() => parseAmountToBigInt('1e-6', 6)).toThrow();
    expect(() => parseAmountToBigInt('0.0000001', 6)).toThrow();
  });

  it('formats raw amounts back to decimal strings', () => {
    expect(formatRawAmount(123_456_789_000n, 9)).toBe('123.456789000');
    expect(formatRawAmount(1n, 6)).toBe('0.000001');
  });
});

describe('rawPercent', () => {
  it('computes percentage shares in BigInt, rounded down', () => {
    expect(rawPercent(100n, 25)).toBe(25n);
    expect(rawPercent(101n, 25)).toBe(25n);
    expect(rawPercent(9_999_999_999_999_999n, 100)).toBe(9_999_999_999_999_999n);
    expect(rawPercent(100n, 0)).toBe(0n);
  });

  it('returns 0n for invalid percentages', () => {
    expect(rawPercent(100n, 150)).toBe(0n);
    expect(rawPercent(100n, NaN)).toBe(0n);
  });
});
