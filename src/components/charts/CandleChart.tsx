'use client';

/**
 * CandleChart — candlestick + volume histogram using lightweight-charts v5.
 * Apache 2.0 licensed (TradingView). See docs/DATA_LICENSING_POLICY.md §1.6.
 *
 * Always loaded via next/dynamic with ssr:false (this file IS the dynamic target).
 * Uses CSS token variables — no raw hex colors.
 */

import * as React from 'react';
import { StaleDataBadge } from '@/components/ui/StaleDataBadge';
import { ChartSkeleton } from './ChartSkeleton';
import type { NormalizedCandle, Timeframe } from '@/lib/domain/market';

type IChartApi = import('lightweight-charts').IChartApi;

const TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1h', '4h', '1d'];

export interface CandleChartProps {
  pairAddress: string;
  initialTimeframe?: Timeframe;
  className?: string;
}

function getCssVar(name: string): string {
  if (typeof window === 'undefined') return '#888'; // allow-hex: canvas SSR fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function buildChartOptions() {
  // allow-hex: lightweight-charts requires literal color strings; CSS vars primary
  return {
    layout: {
      background: { color: getCssVar('--gh-card') || '#242424' }, // allow-hex: chart lib fallback
      textColor: getCssVar('--gh-muted') || '#aaaaaa', // allow-hex: chart lib fallback
      fontSize: 11,
    },
    grid: {
      vertLines: { color: getCssVar('--gh-border-subtle') || '#3a3a3a' }, // allow-hex: chart lib fallback
      horzLines: { color: getCssVar('--gh-border-subtle') || '#3a3a3a' }, // allow-hex: chart lib fallback
    },
    crosshair: { mode: 1 },
    rightPriceScale: {
      borderColor: getCssVar('--gh-border') || '#444444', // allow-hex: chart lib fallback
    },
    timeScale: {
      borderColor: getCssVar('--gh-border') || '#444444', // allow-hex: chart lib fallback
      timeVisible: true,
      secondsVisible: false,
    },
    handleScroll: true,
    handleScale: true,
  };
}

function candlesToLightweight(candles: NormalizedCandle[]) {
  return candles.map((c) => ({
    time: Math.floor(c.timestamp / 1000) as import('lightweight-charts').UTCTimestamp,
    open: parseFloat(c.open),
    high: parseFloat(c.high),
    low: parseFloat(c.low),
    close: parseFloat(c.close),
  }));
}

function volumeToHistogram(candles: NormalizedCandle[]) {
  // allow-hex: lightweight-charts color; CSS var primary, hex fallback
  return candles.map((c) => ({
    time: Math.floor(c.timestamp / 1000) as import('lightweight-charts').UTCTimestamp,
    value: parseFloat(c.volume),
    color:
      parseFloat(c.close) >= parseFloat(c.open)
        ? (getCssVar('--gh-green') || '#5cb85c') + '99' // allow-hex: chart lib fallback
        : (getCssVar('--gh-red') || '#d9534f') + '99', // allow-hex: chart lib fallback
  }));
}

export function CandleChart({ pairAddress, initialTimeframe = '1h', className }: CandleChartProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const chartRef = React.useRef<IChartApi | null>(null);

  const [timeframe, setTimeframe] = React.useState<Timeframe>(initialTimeframe);
  const [candles, setCandles] = React.useState<NormalizedCandle[] | null>(null);
  const [fetchedAt, setFetchedAt] = React.useState<number>(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [switching, setSwitching] = React.useState(false);

  // Fetch candles
  React.useEffect(() => {
    if (!pairAddress) return;
    setSwitching(true);
    setLoading(candles === null);

    const controller = new AbortController();
    fetch(`/api/market/history/${pairAddress}?tf=${timeframe}&limit=300`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<{ candles: NormalizedCandle[] } | { status: string; warnings: string[] }>;
      })
      .then((data) => {
        if ('status' in data) {
          setError('Price history unavailable for this pair.');
          setCandles([]);
        } else {
          setCandles(data.candles ?? []);
          setFetchedAt(Date.now());
          setError(null);
        }
      })
      .catch((err) => {
        if (err instanceof Error && err.name !== 'AbortError') {
          setError('Failed to load chart data.');
        }
      })
      .finally(() => {
        setLoading(false);
        setSwitching(false);
      });

    return () => controller.abort();
  }, [pairAddress, timeframe]); // eslint-disable-line react-hooks/exhaustive-deps

  // Build / update lightweight-charts instance
  React.useEffect(() => {
    if (!containerRef.current || !candles || candles.length === 0) return;

    let chart: IChartApi;

    // Dynamic import to keep chart code out of server bundle
    import('lightweight-charts').then(({ createChart, CandlestickSeries, HistogramSeries }) => {
      if (!containerRef.current) return;

      // Dispose previous instance
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }

      chart = createChart(containerRef.current, {
        ...buildChartOptions(),
        width: containerRef.current.clientWidth,
        height: 280,
      });
      chartRef.current = chart;

      const candleSeries = chart.addSeries(CandlestickSeries, {
        // allow-hex: lightweight-charts series config; CSS vars primary
        upColor: getCssVar('--gh-green') || '#5cb85c', // allow-hex: chart lib fallback
        downColor: getCssVar('--gh-red') || '#d9534f', // allow-hex: chart lib fallback
        borderVisible: false,
        wickUpColor: getCssVar('--gh-green') || '#5cb85c', // allow-hex: chart lib fallback
        wickDownColor: getCssVar('--gh-red') || '#d9534f', // allow-hex: chart lib fallback
      });

      const volumeSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: 'volume',
      });
      chart.priceScale('volume').applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
      });

      const sortedCandles = [...candles].sort((a, b) => a.timestamp - b.timestamp);
      candleSeries.setData(candlesToLightweight(sortedCandles));
      volumeSeries.setData(volumeToHistogram(sortedCandles));

      chart.timeScale().fitContent();

      // Handle resize
      const ro = new ResizeObserver(() => {
        if (containerRef.current) {
          chart.applyOptions({ width: containerRef.current.clientWidth });
        }
      });
      if (containerRef.current) ro.observe(containerRef.current);

      return () => {
        ro.disconnect();
      };
    });

    return () => {
      // Cleanup handled on next run
    };
  }, [candles]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, []);

  return (
    <div className={className} style={{ opacity: switching ? 0.6 : 1, transition: 'opacity 200ms' }}>
      {/* Timeframe switcher */}
      <div className="mb-2 flex items-center gap-1">
        {TIMEFRAMES.map((tf) => (
          <button
            key={tf}
            onClick={() => setTimeframe(tf)}
            className={
              'rounded px-2 py-1 text-xs font-medium transition-colors ' +
              (timeframe === tf
                ? 'bg-gh-raised text-gh-text'
                : 'text-gh-muted hover:text-gh-text')
            }
          >
            {tf}
          </button>
        ))}
      </div>

      {/* Chart area */}
      {loading ? (
        <ChartSkeleton height={280} />
      ) : error ? (
        <div className="flex h-[280px] items-center justify-center rounded-md border border-gh-border-subtle bg-gh-surface">
          <p className="text-sm text-gh-muted">{error}</p>
        </div>
      ) : candles && candles.length === 0 ? (
        <div className="flex h-[280px] items-center justify-center rounded-md border border-gh-border-subtle bg-gh-surface">
          <p className="text-sm text-gh-muted">No candle data available for this pair.</p>
        </div>
      ) : (
        <div ref={containerRef} className="w-full rounded-md overflow-hidden" />
      )}

      {/* Footer */}
      <div className="mt-1 flex items-center justify-between text-[10px] text-gh-muted">
        <span>Source: GeckoTerminal · {timeframe}</span>
        <div className="flex items-center gap-2">
          {fetchedAt > 0 && <StaleDataBadge timestamp={fetchedAt} />}
          <span className="opacity-60">Powered by lightweight-charts (Apache 2.0)</span>
        </div>
      </div>
    </div>
  );
}
