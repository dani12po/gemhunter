/**
 * Price series analysis — deterministic, no AI.
 *
 * All computations are mathematical; no predictions or investment signals.
 * Follows vision doc §3.1: separate Observed / Calculated / Unknown.
 *
 * "Wash trading hint" is explicitly labelled as a *hint* — it is a statistical
 * signal, not a confirmed finding. Never use it to definitively label a token.
 */

import type { PriceSeries, NormalizedCandle } from '../domain/market';

// ---------------------------------------------------------------------------
// Output types
// ---------------------------------------------------------------------------

export type Trend = 'up' | 'down' | 'sideways';

export interface PriceAnalysisSummary {
  /** Directly observable facts with no inference. */
  observed: string[];
  /** Values computed from the data with named formulas. */
  calculated: string[];
  /** Fields that could not be determined from the available data. */
  unknown: string[];
}

export interface PriceAnalysis {
  /** Overall price direction over the series. */
  trend: Trend;
  /**
   * Volatility as a normalized ATR-like percentage.
   * Computed as: mean(|high-low| / close) × 100
   * Returns '0.00' on empty or zero-price series.
   */
  volatility: string;
  /** True when the last candle's volume exceeds 2× the 24h average. */
  volumeSpike: boolean;
  /**
   * Liquidity/volume ratio as a string.
   * '—' when liquidity is unavailable (D6).
   */
  liquidityVolumeRatio: string;
  /**
   * Buy/sell transaction imbalance as a percentage string.
   * Positive = buy-heavy, negative = sell-heavy.
   * '—' when buy/sell counts are not available.
   */
  buySellImbalance: string;
  /**
   * *HINT ONLY* — volume/liquidity ratio outlier suggesting possible wash trading.
   * This is a statistical signal, NOT a confirmed finding.
   * Labelled as hint because a high ratio alone does not prove wash trading.
   */
  washTradingHint: boolean;
  /** Plain-language summary (Observed / Calculated / Unknown). */
  summary: PriceAnalysisSummary;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function safeParseFloat(s: string): number {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function trendFromSlope(opens: number[], closes: number[]): Trend {
  if (opens.length === 0) return 'sideways';
  const first = opens[0];
  const last = closes[closes.length - 1];
  if (first === 0) return 'sideways';
  const changePct = ((last - first) / first) * 100;
  if (changePct > 2) return 'up';
  if (changePct < -2) return 'down';
  return 'sideways';
}

// ---------------------------------------------------------------------------
// Main function
// ---------------------------------------------------------------------------

/**
 * Analyze a PriceSeries and return deterministic metrics.
 *
 * Always returns a PriceAnalysis — empty / stale / malformed series produce
 * zeroed metrics with appropriate 'unknown' fields.
 *
 * @param series - The price series to analyze. May be empty.
 * @param liquidityUsd - Optional current liquidity in USD (string). Used for ratio.
 * @param buys24h - Optional buy transaction count over 24h.
 * @param sells24h - Optional sell transaction count over 24h.
 */
export function analyzePriceSeries(
  series: PriceSeries,
  liquidityUsd?: string,
  buys24h?: number,
  sells24h?: number,
): PriceAnalysis {
  const observed: string[] = [];
  const calculated: string[] = [];
  const unknown: string[] = [];

  // ── Empty / degenerate series ───────────────────────────────────────────
  if (!series.candles || series.candles.length === 0) {
    unknown.push('No candle data available for this pair and timeframe.');
    return {
      trend: 'sideways',
      volatility: '0.00',
      volumeSpike: false,
      liquidityVolumeRatio: '—',
      buySellImbalance: '—',
      washTradingHint: false,
      summary: { observed, calculated, unknown },
    };
  }

  const candles = [...series.candles].sort((a, b) => a.timestamp - b.timestamp);
  const n = candles.length;

  // ── Parse numeric values ─────────────────────────────────────────────────
  const opens = candles.map((c: NormalizedCandle) => safeParseFloat(c.open));
  const highs = candles.map((c: NormalizedCandle) => safeParseFloat(c.high));
  const lows = candles.map((c: NormalizedCandle) => safeParseFloat(c.low));
  const closes = candles.map((c: NormalizedCandle) => safeParseFloat(c.close));
  const volumes = candles.map((c: NormalizedCandle) => safeParseFloat(c.volume));

  observed.push(`${n} candles (${series.timeframe}) from ${new Date(candles[0].timestamp).toISOString()} to ${new Date(candles[n - 1].timestamp).toISOString()}`);

  // ── Trend ────────────────────────────────────────────────────────────────
  const trend = trendFromSlope(opens, closes);
  const firstClose = closes[0];
  const lastClose = closes[n - 1];
  const totalChangePct =
    firstClose > 0
      ? (((lastClose - firstClose) / firstClose) * 100).toFixed(2)
      : '0.00';
  calculated.push(`Trend: ${trend} (price change over series: ${totalChangePct}%)`);

  // ── Volatility (normalized ATR-like) ─────────────────────────────────────
  const trueRanges = candles.map((_, i) => {
    const hl = highs[i] - lows[i];
    const c = closes[i];
    return c > 0 ? (hl / c) * 100 : 0;
  });
  const volatility = mean(trueRanges).toFixed(2);
  calculated.push(`Volatility (mean H-L/Close): ${volatility}%`);

  // ── Volume spike ─────────────────────────────────────────────────────────
  const avgVolume = mean(volumes);
  const lastVolume = volumes[volumes.length - 1];
  const volumeSpike = avgVolume > 0 && lastVolume > 2 * avgVolume;
  if (volumeSpike) {
    observed.push(
      `Volume spike: last candle volume ${lastVolume.toFixed(0)} is ${(lastVolume / avgVolume).toFixed(1)}× the series average.`,
    );
  }
  calculated.push(`Average volume: ${avgVolume.toFixed(0)}, last candle: ${lastVolume.toFixed(0)}`);

  // ── Total volume (sum) ────────────────────────────────────────────────────
  const totalVolume = volumes.reduce((a, b) => a + b, 0);

  // ── Liquidity/volume ratio ────────────────────────────────────────────────
  let liquidityVolumeRatio = '—';
  if (liquidityUsd !== undefined && liquidityUsd !== '' && liquidityUsd !== '0') {
    const liq = safeParseFloat(liquidityUsd);
    if (liq > 0 && totalVolume > 0) {
      liquidityVolumeRatio = (totalVolume / liq).toFixed(4);
      calculated.push(`Liquidity/volume ratio: ${liquidityVolumeRatio} (volume ${totalVolume.toFixed(0)} / liquidity ${liq.toFixed(0)})`);
    } else {
      unknown.push('Liquidity or volume is 0 — ratio cannot be computed.');
    }
  } else {
    unknown.push('Liquidity data not provided — cannot compute liquidity/volume ratio.');
  }

  // ── Buy/sell imbalance ────────────────────────────────────────────────────
  let buySellImbalance = '—';
  if (buys24h !== undefined && sells24h !== undefined) {
    const total = buys24h + sells24h;
    if (total > 0) {
      const imbalance = ((buys24h - sells24h) / total) * 100;
      buySellImbalance = `${imbalance >= 0 ? '+' : ''}${imbalance.toFixed(1)}%`;
      observed.push(`Buy/sell imbalance over 24h: ${buySellImbalance} (${buys24h} buys, ${sells24h} sells)`);
    } else {
      unknown.push('No transactions in 24h — buy/sell imbalance unavailable.');
    }
  } else {
    unknown.push('Buy/sell transaction counts not provided — imbalance unavailable.');
  }

  // ── Wash trading hint ─────────────────────────────────────────────────────
  // Heuristic: volume/liquidity > 50× the series period suggests possible wash trading.
  // This is a *hint* — false positives are common on newly launched tokens.
  let washTradingHint = false;
  if (liquidityVolumeRatio !== '—') {
    const ratio = parseFloat(liquidityVolumeRatio);
    if (Number.isFinite(ratio) && ratio > 50) {
      washTradingHint = true;
      calculated.push(
        `*Wash trading hint*: volume/liquidity ratio ${ratio.toFixed(2)} exceeds 50× threshold. ` +
        `This is a statistical hint, NOT a confirmed finding — verify independently.`,
      );
    }
  }

  return {
    trend,
    volatility,
    volumeSpike,
    liquidityVolumeRatio,
    buySellImbalance,
    washTradingHint,
    summary: { observed, calculated, unknown },
  };
}
