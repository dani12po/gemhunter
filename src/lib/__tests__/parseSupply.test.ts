import { describe, it, expect } from 'vitest';
import { parseSupplyToBigInt, formatRawSupply, U64_MAX } from '../token/parseSupply';

describe('parseSupplyToBigInt', () => {
  it('parses plain integers with decimals', () => {
    expect(parseSupplyToBigInt('1', 9)).toBe(1_000_000_000n);
    expect(parseSupplyToBigInt('1000000000', 6)).toBe(1_000_000_000_000_000n);
  });

  it('parses mixed integer/fractional values', () => {
    expect(parseSupplyToBigInt('1.5', 6)).toBe(1_500_000n);
    expect(parseSupplyToBigInt('0.000000001', 9)).toBe(1n);
    expect(parseSupplyToBigInt('18446744073.709551615', 9)).toBe(U64_MAX);
  });

  it('accepts the exact u64 maximum', () => {
    expect(parseSupplyToBigInt('18446744073709551615', 0)).toBe(U64_MAX);
  });

  it('pads and truncates fractional digits correctly', () => {
    expect(parseSupplyToBigInt('1.5', 9)).toBe(1_500_000_000n);
    expect(parseSupplyToBigInt('1.50', 2)).toBe(150n);
    expect(parseSupplyToBigInt('1.5', 1)).toBe(15n);
  });

  it('rejects scientific notation', () => {
    expect(() => parseSupplyToBigInt('1e9', 9)).toThrow();
    expect(() => parseSupplyToBigInt('1E9', 9)).toThrow();
    expect(() => parseSupplyToBigInt('1.5e3', 9)).toThrow();
  });

  it('rejects negative values', () => {
    expect(() => parseSupplyToBigInt('-5', 9)).toThrow();
    expect(() => parseSupplyToBigInt('-0.1', 9)).toThrow();
  });

  it('rejects malformed values', () => {
    expect(() => parseSupplyToBigInt('1.5.3', 9)).toThrow();
    expect(() => parseSupplyToBigInt('abc', 9)).toThrow();
    expect(() => parseSupplyToBigInt('', 9)).toThrow();
    expect(() => parseSupplyToBigInt('  ', 9)).toThrow();
    expect(() => parseSupplyToBigInt('1,000', 9)).toThrow();
    expect(() => parseSupplyToBigInt('0x10', 9)).toThrow();
  });

  it('rejects more fractional digits than decimals', () => {
    expect(() => parseSupplyToBigInt('0.000000001', 6)).toThrow();
    expect(() => parseSupplyToBigInt('1.23', 1)).toThrow();
  });

  it('rejects values exceeding u64 max', () => {
    expect(() => parseSupplyToBigInt('18446744073709551616', 0)).toThrow();
    expect(() => parseSupplyToBigInt('18446744073.709551616', 9)).toThrow();
    expect(() => parseSupplyToBigInt('99999999999999999999999', 0)).toThrow();
  });

  it('rejects invalid decimals argument', () => {
    expect(() => parseSupplyToBigInt('1', 10)).toThrow();
    expect(() => parseSupplyToBigInt('1', -1)).toThrow();
    expect(() => parseSupplyToBigInt('1', 1.5)).toThrow();
  });
});

describe('formatRawSupply', () => {
  it('round-trips parse results', () => {
    expect(formatRawSupply(parseSupplyToBigInt('1.5', 6), 6)).toBe('1.500000');
    expect(formatRawSupply(parseSupplyToBigInt('18446744073.709551615', 9), 9)).toBe(
      '18446744073.709551615',
    );
    expect(formatRawSupply(parseSupplyToBigInt('1000000000', 0), 0)).toBe('1000000000');
  });

  it('renders zero and sub-unit values', () => {
    expect(formatRawSupply(0n, 9)).toBe('0.000000000');
    expect(formatRawSupply(1n, 9)).toBe('0.000000001');
  });
});
