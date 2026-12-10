'use client';

/**
 * LiquidityChart — SVG area chart for liquidity over time.
 *
 * Uses SVG directly (no extra library) since the liquidity series is typically
 * just a single point from the current snapshot (historical depth limitation D6).
 * When more points are available, renders an area chart.
 */

import * as React from 'react';
import { StaleDataBadge } from '@/components/ui/StaleDataBadge';
import { ChartSkeleton } from './ChartSkeleton';
import type { LiquiditySnapshot } from '@/lib/domain/market';

export interface LiquidityChartProps {
  pairAddress: string;
  className?: string;
}

function fmtUsd(val: string): string {
  const n = parseFloat(val);
  if (!Number.isFinite(n)) return '—';
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(2)}K`;
  return `$${n.toFixed(2)}`;
}

function AreaPath({
  snapshots,
  width,
  height,
}: {
  snapshots: LiquiditySnapshot[];
  width: number;
  height: number;
}) {
  if (snapshots.length < 2) return null;

  const values = snapshots.map((s) => parseFloat(s.liquidityUsd));
  const min = Math.min(...values) * 0.95;
  const max = Math.max(...values) * 1.05;
  const range = max - min || 1;
  const pad = { l: 8, r: 8, t: 8, b: 8 };
  const w = width - pad.l - pad.r;
  const h = height - pad.t - pad.b;
  const stepX = w / (snapshots.length - 1);

  const pts = snapshots.map((s, i) => {
    const x = pad.l + i * stepX;
    const y = pad.t + h - ((parseFloat(s.liquidityUsd) - min) / range) * h;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M${pts.join(' L')}`;
  const areaPath = `${linePath} L${(pad.l + w).toFixed(1)},${(pad.t + h).toFixed(1)} L${pad.l.toFixed(1)},${(pad.t + h).toFixed(1)} Z`;

  return (
    <>
      <defs>
        <linearGradient id="liq-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--gh-blue)" stopOpacity="0.4" />
          <stop offset="100%" stopColor="var(--gh-blue)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#liq-grad)" />
      <path d={linePath} fill="none" stroke="var(--gh-blue)" strokeWidth="1.5" />
    </>
  );
}

export function LiquidityChart({ pairAddress, className }: LiquidityChartProps) {
  const [snapshots, setSnapshots] = React.useState<LiquiditySnapshot[] | null>(null);
  const [fetchedAt, setFetchedAt] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [warnings, setWarnings] = React.useState<string[]>([]);
  const svgRef = React.useRef<SVGSVGElement>(null);
  const [dims, setDims] = React.useState({ w: 400, h: 120 });

  React.useEffect(() => {
    if (!pairAddress) return;
    setLoading(true);
    const controller = new AbortController();

    fetch(`/api/market/liquidity/${pairAddress}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<{
          data: LiquiditySnapshot[];
          warnings: string[];
        } | {
          status: string;
          warnings: string[];
        }>;
      })
      .then((data) => {
        if ('data' in data) {
          setSnapshots(data.data ?? []);
          setWarnings(data.warnings ?? []);
          setFetchedAt(Date.now());
        } else {
          setSnapshots([]);
          setWarnings(data.warnings ?? []);
        }
      })
      .catch((err) => {
        if (err instanceof Error && err.name !== 'AbortError') {
          setWarnings(['Failed to load liquidity data.']);
          setSnapshots([]);
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [pairAddress]);

  React.useEffect(() => {
    if (!svgRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setDims({ w: rect.width, h: 120 });
    });
    ro.observe(svgRef.current.parentElement ?? svgRef.current);
    return () => ro.disconnect();
  }, []);

  if (loading) return <ChartSkeleton height={120} className={className} />;

  const latest = snapshots?.[snapshots.length - 1];

  return (
    <div className={className}>
      {/* Stats row */}
      <div className="mb-2 flex items-baseline gap-4">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-gh-muted">Liquidity</div>
          <div className="text-lg font-mono font-semibold text-gh-text">
            {latest ? fmtUsd(latest.liquidityUsd) : '—'}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-gh-muted">Reserve data</div>
          <div className="text-sm font-mono text-gh-muted">
            {latest?.reserve0 === '0' ? 'Not available (D6)' : latest?.reserve0 ?? '—'}
          </div>
        </div>
      </div>

      {/* Chart */}
      {snapshots && snapshots.length >= 2 ? (
        <svg
          ref={svgRef}
          width="100%"
          height={dims.h}
          viewBox={`0 0 ${dims.w} ${dims.h}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="rounded-sm bg-gh-surface"
        >
          <AreaPath snapshots={snapshots} width={dims.w} height={dims.h} />
        </svg>
      ) : (
        <div className="flex h-20 items-center justify-center rounded-md border border-gh-border-subtle bg-gh-surface">
          <p className="text-xs text-gh-muted">
            Only current snapshot available — historical depth requires a paid indexer.
          </p>
        </div>
      )}

      {/* Warnings */}
      {warnings.length > 0 && (
        <ul className="mt-1 space-y-0.5">
          {warnings.map((w, i) => (
            <li key={i} className="text-[10px] text-gh-muted">
              ⚠ {w}
            </li>
          ))}
        </ul>
      )}

      {/* Footer */}
      <div className="mt-1 flex items-center justify-between text-[10px] text-gh-muted">
        <span>Source: DexScreener</span>
        {fetchedAt > 0 && <StaleDataBadge timestamp={fetchedAt} />}
      </div>
    </div>
  );
}
