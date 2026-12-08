import { describe, it, expect } from 'vitest';
import Decimal from 'decimal.js';
import {
  formatAmount,
  toRaw,
  calcLpReceived,
  calcRemoveOutput,
  poolRatio,
  sharePercent,
} from '@/features/liquidity/utils/math';
import { applySlippage, slippagePct } from '@/features/liquidity/utils/slippage';

Decimal.set({ precision: 30 });

describe('liquidity math', () => {
  describe('toRaw', () => {
    it('converts decimal strings to raw units matching Decimal.js', () => {
      expect(toRaw('1.5', 6)).toBe(1_500_000n);
      expect(toRaw('0.000001', 6)).toBe(1n);
      expect(toRaw('123.456789', 9)).toBe(123_456_789_000n);
      const expected = new Decimal('12.345678901234').mul(new Decimal(10).pow(12));
      expect(toRaw('12.345678901234', 12)).toBe(BigInt(expected.toFixed(0)));
    });

    it('returns 0n for invalid or empty input', () => {
      expect(toRaw('', 6)).toBe(0n);
      expect(toRaw('abc', 6)).toBe(0n);
      expect(toRaw('NaN', 6)).toBe(0n);
    });
  });

  describe('formatAmount', () => {
    it('formats raw units with the requested precision', () => {
      expect(formatAmount(1_500_000n, 6)).toBe('1.5000');
      expect(formatAmount(1n, 9, 9)).toBe('0.000000001');
      expect(formatAmount(0n, 9)).toBe('0');
    });
  });

  describe('calcLpReceived', () => {
    it('initial pool: sqrt(x*y) minus minimum liquidity', () => {
      const pool = { lpSupply: 0n, reserveA: 0n, reserveB: 0n };
      // 10 SOL * 1000 tokens (raw, 6 decimals)
      const rawA = 10_000_000n;
      const rawB = 1_000_000_000n;
      const lp = calcLpReceived(pool, rawA, rawB);
      expect(lp).toBe(BigInt(Math.floor(Math.sqrt(10_000_000 * 1_000_000_000))) - 1000n);
    });

    it('returns 0 when the initial sqrt is below minimum liquidity', () => {
      const pool = { lpSupply: 0n, reserveA: 0n, reserveB: 0n };
      expect(calcLpReceived(pool, 0n, 0n)).toBe(0n);
      expect(calcLpReceived(pool, 1n, 1n)).toBe(0n);
    });

    it('existing pool: proportional share, taking the minimum side', () => {
      const pool = { lpSupply: 1_000_000n, reserveA: 500_000n, reserveB: 2_000_000n };
      // Add exactly 10% of reserves → 10% of LP supply
      const lp = calcLpReceived(pool, 50_000n, 200_000n);
      expect(lp).toBe(100_000n);
      // Skewed input takes the smaller side
      const lpSkew = calcLpReceived(pool, 50_000n, 400_000n);
      expect(lpSkew).toBe(100_000n);
    });
  });

  describe('calcRemoveOutput', () => {
    it('proportional withdrawal of both reserves', () => {
      const pool = { lpSupply: 1_000_000n, reserveA: 500_000n, reserveB: 2_000_000n };
      const { outA, outB } = calcRemoveOutput(pool, 250_000n);
      expect(outA).toBe(125_000n);
      expect(outB).toBe(500_000n);
    });

    it('returns zeros for an empty pool', () => {
      const pool = { lpSupply: 0n, reserveA: 100n, reserveB: 100n };
      expect(calcRemoveOutput(pool, 100n)).toEqual({ outA: 0n, outB: 0n });
    });
  });

  describe('poolRatio / sharePercent', () => {
    it('computes the A/B price with decimals applied', () => {
      const pool = { lpSupply: 100n, reserveA: 500_000n, reserveB: 1_000_000n };
      expect(poolRatio(pool, 6, 6)).toBe('0.500000');
      expect(poolRatio(pool, 6, 3)).toBe('0.000500');
    });

    it('computes the holder share percent', () => {
      expect(sharePercent(25_000n, 100_000n)).toBe('25.0000');
      expect(sharePercent(1n, 3n)).toBe('33.3333');
      expect(sharePercent(100n, 0n)).toBe('0');
    });
  });
});

describe('slippage', () => {
  it('applySlippage reduces the amount, rounding down', () => {
    expect(applySlippage(1_000_000n, 100)).toBe(990_000n);
    expect(applySlippage(1_000_000n, 0)).toBe(1_000_000n);
    expect(applySlippage(1_000_000n, 10_000)).toBe(0n);
    expect(applySlippage(999n, 1)).toBe(998n); // floor, not round
  });

  it('applySlippage rejects out-of-range bps', () => {
    expect(() => applySlippage(1n, -1)).toThrow();
    expect(() => applySlippage(1n, 10_001)).toThrow();
    expect(() => applySlippage(1n, NaN)).toThrow();
  });

  it('slippagePct renders human percentages', () => {
    expect(slippagePct(100)).toBe('1%');
    expect(slippagePct(150)).toBe('1.5%');
    expect(slippagePct(25)).toBe('0.25%');
    expect(slippagePct(0)).toBe('0%');
    expect(() => slippagePct(10_001)).toThrow();
  });
});
