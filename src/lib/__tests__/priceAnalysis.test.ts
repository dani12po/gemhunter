/**
 * Tests for src/lib/analysis/priceAnalysis.ts
 *
 * Covers: normal series, empty series, single candle, stale data,
 * all-zero volumes, volume spike, wash trading hint, buy/sell imbalance.
 */
import { describe, it, expect } from 'vitest';
import { analyzePriceSeries } from '../analysis/priceAnalysis';
import type { PriceSeries, NormalizedCandle } from '../domain/market';
import { makeProvenance } from '../domain/provenance';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const PROV = makeProvenance({
  providerId: 'geckoterminal',
  sourceName: 'GeckoTerminal',
  fetchedAt: Date.now(),
  staleAfterMs: 60_000,
  confidence: 'medium',
  licenseClass: 'public',
});

function makeCandle(
  timestamp: number,
  o: number,
  h: number,
  l: number,
  c: number,
  v: number,
): NormalizedCandle {
  return {
    timestamp,
    open: String(o),
    high: String(h),
    low: String(l),
    close: String(c),
    volume: String(v),
    provenance: PROV,
  };
}

function makeSeries(candles: NormalizedCandle[]): PriceSeries {
  return {
    candles,
    timeframe: '1h',
    pairAddress: 'TEST_PAIR',
    provenance: [PROV],
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('analyzePriceSeries', () => {
  describe('empty series', () => {
    it('returns sideways trend with safe defaults', () => {
      const result = analyzePriceSeries(makeSeries([]));
      expect(result.trend).toBe('sideways');
      expect(result.volatility).toBe('0.00');
      expect(result.volumeSpike).toBe(false);
      expect(result.liquidityVolumeRatio).toBe('—');
      expect(result.buySellImbalance).toBe('—');
      expect(result.washTradingHint).toBe(false);
    });

    it('puts a message in unknown[]', () => {
      const result = analyzePriceSeries(makeSeries([]));
      expect(result.summary.unknown.length).toBeGreaterThan(0);
    });
  });

  describe('single candle', () => {
    it('returns no volume spike', () => {
      const candles = [makeCandle(1_000_000, 1, 1.1, 0.9, 1.05, 500)];
      const result = analyzePriceSeries(makeSeries(candles));
      // With a single candle, avgVolume === lastVolume, so no spike
      expect(result.volumeSpike).toBe(false);
    });
  });

  describe('normal uptrend series', () => {
    const candles = Array.from({ length: 24 }, (_, i) =>
      makeCandle(
        (i + 1) * 3_600_000,
        1 + i * 0.01,
        1 + i * 0.01 + 0.005,
        1 + i * 0.01 - 0.003,
        1 + (i + 1) * 0.01,
        1000 + i * 10,
      ),
    );

    it('detects uptrend', () => {
      const result = analyzePriceSeries(makeSeries(candles));
      expect(result.trend).toBe('up');
    });

    it('computes non-zero volatility', () => {
      const result = analyzePriceSeries(makeSeries(candles));
      const v = parseFloat(result.volatility);
      expect(v).toBeGreaterThan(0);
    });

    it('no volume spike in smooth series', () => {
      const result = analyzePriceSeries(makeSeries(candles));
      expect(result.volumeSpike).toBe(false);
    });

    it('provides calculated entries', () => {
      const result = analyzePriceSeries(makeSeries(candles));
      expect(result.summary.calculated.length).toBeGreaterThan(0);
    });
  });

  describe('downtrend series', () => {
    const candles = Array.from({ length: 24 }, (_, i) =>
      makeCandle(
        (i + 1) * 3_600_000,
        2 - i * 0.05,
        2 - i * 0.05 + 0.01,
        2 - i * 0.05 - 0.01,
        2 - (i + 1) * 0.05,
        800,
      ),
    );

    it('detects downtrend', () => {
      const result = analyzePriceSeries(makeSeries(candles));
      expect(result.trend).toBe('down');
    });
  });

  describe('sideways series', () => {
    const candles = Array.from({ length: 10 }, (_, i) =>
      makeCandle((i + 1) * 3_600_000, 1, 1.01, 0.99, 1, 500),
    );

    it('detects sideways', () => {
      const result = analyzePriceSeries(makeSeries(candles));
      expect(result.trend).toBe('sideways');
    });
  });

  describe('volume spike', () => {
    it('flags spike when last candle is >2x average', () => {
      const candles = [
        ...Array.from({ length: 23 }, (_, i) =>
          makeCandle((i + 1) * 3_600_000, 1, 1.01, 0.99, 1, 100),
        ),
        makeCandle(24 * 3_600_000, 1, 1.05, 0.98, 1, 10_000), // spike
      ];
      const result = analyzePriceSeries(makeSeries(candles));
      expect(result.volumeSpike).toBe(true);
    });

    it('does not flag when volumes are uniform', () => {
      const candles = Array.from({ length: 24 }, (_, i) =>
        makeCandle((i + 1) * 3_600_000, 1, 1.01, 0.99, 1, 100),
      );
      const result = analyzePriceSeries(makeSeries(candles));
      expect(result.volumeSpike).toBe(false);
    });
  });

  describe('all-zero volumes', () => {
    it('handles gracefully without throwing', () => {
      const candles = Array.from({ length: 5 }, (_, i) =>
        makeCandle((i + 1) * 3_600_000, 1, 1.01, 0.99, 1, 0),
      );
      expect(() => analyzePriceSeries(makeSeries(candles))).not.toThrow();
      const result = analyzePriceSeries(makeSeries(candles));
      expect(result.volumeSpike).toBe(false);
    });
  });

  describe('stale data (old timestamps)', () => {
    it('still computes trend without throwing', () => {
      const staleTs = Date.now() - 7 * 24 * 60 * 60 * 1000; // 7 days ago
      const candles = Array.from({ length: 5 }, (_, i) =>
        makeCandle(staleTs + i * 3_600_000, 1 + i * 0.1, 1.1 + i * 0.1, 0.9, 1 + i * 0.1, 500),
      );
      expect(() => analyzePriceSeries(makeSeries(candles))).not.toThrow();
      const result = analyzePriceSeries(makeSeries(candles));
      expect(result.trend).toBe('up');
    });
  });

  describe('liquidity/volume ratio', () => {
    const candles = Array.from({ length: 5 }, (_, i) =>
      makeCandle((i + 1) * 3_600_000, 1, 1.01, 0.99, 1, 1000),
    );

    it('computes ratio when liquidity provided', () => {
      const result = analyzePriceSeries(makeSeries(candles), '5000');
      expect(result.liquidityVolumeRatio).not.toBe('—');
      const v = parseFloat(result.liquidityVolumeRatio);
      expect(v).toBeGreaterThan(0);
    });

    it('returns — when liquidity not provided', () => {
      const result = analyzePriceSeries(makeSeries(candles));
      expect(result.liquidityVolumeRatio).toBe('—');
    });
  });

  describe('buy/sell imbalance', () => {
    const candles = [makeCandle(3_600_000, 1, 1.05, 0.95, 1.02, 1000)];

    it('computes positive imbalance when buys > sells', () => {
      const result = analyzePriceSeries(makeSeries(candles), undefined, 700, 300);
      const v = parseFloat(result.buySellImbalance);
      expect(v).toBeGreaterThan(0);
    });

    it('computes negative imbalance when sells > buys', () => {
      const result = analyzePriceSeries(makeSeries(candles), undefined, 200, 800);
      const v = parseFloat(result.buySellImbalance);
      expect(v).toBeLessThan(0);
    });

    it('returns — when counts not provided', () => {
      const result = analyzePriceSeries(makeSeries(candles));
      expect(result.buySellImbalance).toBe('—');
    });
  });

  describe('wash trading hint', () => {
    it('flags when volume/liquidity ratio > 50', () => {
      // 5 candles × 1000 volume = 5000 total; liquidity 50 → ratio 100
      const candles = Array.from({ length: 5 }, (_, i) =>
        makeCandle((i + 1) * 3_600_000, 1, 1.01, 0.99, 1, 1000),
      );
      const result = analyzePriceSeries(makeSeries(candles), '50');
      expect(result.washTradingHint).toBe(true);
    });

    it('does not flag when ratio is normal', () => {
      const candles = Array.from({ length: 5 }, (_, i) =>
        makeCandle((i + 1) * 3_600_000, 1, 1.01, 0.99, 1, 100),
      );
      // 5 × 100 = 500 total volume; liquidity 1,000,000 → ratio = 0.0005 (not suspicious)
      const result = analyzePriceSeries(makeSeries(candles), '1000000');
      expect(result.washTradingHint).toBe(false);
    });
  });

  describe('summary structure', () => {
    it('always has three arrays', () => {
      const result = analyzePriceSeries(makeSeries([]));
      expect(Array.isArray(result.summary.observed)).toBe(true);
      expect(Array.isArray(result.summary.calculated)).toBe(true);
      expect(Array.isArray(result.summary.unknown)).toBe(true);
    });
  });
});
