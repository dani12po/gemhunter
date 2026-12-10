'use client';

/**
 * LiquidityMonitorPanel — liquidity change over snapshots for the focused token.
 * Data: /api/market/liquidity/{pairAddress} (LiquidityChart from P04).
 * Lock status: "Unknown — no on-chain lock evidence available"
 */

import * as React from 'react';
import dynamic from 'next/dynamic';
import { TerminalPanel } from '../TerminalPanel';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ChartSkeleton } from '@/components/charts/ChartSkeleton';
import { Badge } from '@/components/ui/Badge';
import { useTerminal } from '../context';
import { useTerminalPoll } from '@/hooks/useTerminalPoll';

const LiquidityChart = dynamic(
  () => import('@/components/charts/LiquidityChart').then((m) => m.LiquidityChart),
  { ssr: false, loading: () => <ChartSkeleton height={140} /> },
);

interface LiquidityResponse {
  data?: Array<{ liquidityUsd: string; timestamp?: number }>;
  status?: string;
  warnings?: string[];
}

export function LiquidityMonitorPanel() {
  const [expanded, setExpanded] = React.useState(false);
  const { selectedToken } = useTerminal();
  const pair = selectedToken?.pairAddress ?? '';

  const { data, isLoading, isError, refetch, paused, setPaused } = useTerminalPoll<LiquidityResponse>({
    taskKey: `terminal:liquidity:${pair}`,
    queryKey: ['terminal:liquidity', pair],
    url: `/api/market/liquidity/${encodeURIComponent(pair)}`,
    intervalMs: 30_000,
    enabled: pair !== '',
  });

  const snapshots = React.useMemo(() => data?.data ?? [], [data]);
  const updatedAt = data?.data ? Date.now() : 0;

  // Liquidity change % across available snapshots
  const changePct = React.useMemo(() => {
    if (snapshots.length < 2) return null;
    const first = parseFloat(snapshots[0].liquidityUsd);
    const last = parseFloat(snapshots[snapshots.length - 1].liquidityUsd);
    if (!Number.isFinite(first) || first === 0) return null;
    return ((last - first) / first) * 100;
  }, [snapshots]);

  return (
    <TerminalPanel
      title="Liquidity Monitor"
      source="DexScreener"
      updatedAt={pair ? updatedAt : 0}
      paused={pair ? paused : false}
      onTogglePause={() => pair && setPaused(!paused)}
      onRefresh={() => void refetch()}
      expanded={expanded}
      onToggleExpand={() => setExpanded((e) => !e)}
    >
      {!pair && (
        <EmptyState
          title="No token selected"
          description="Select a token to monitor its liquidity."
        />
      )}

      {pair && isLoading && <div className="p-3"><ChartSkeleton height={140} /></div>}

      {pair && isError && (
        <div className="p-3">
          <ErrorState message="Liquidity data unavailable" onRetry={() => void refetch()} />
        </div>
      )}

      {pair && data && (
        <div className="space-y-3 p-3">
          {changePct != null && (
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-gh-muted">Liquidity change (window)</span>
              <span
                className={`font-mono text-sm font-bold ${
                  changePct >= 0 ? 'text-positive' : 'text-negative'
                }`}
              >
                {changePct >= 0 ? '+' : ''}{changePct.toFixed(2)}%
              </span>
            </div>
          )}

          <LiquidityChart pairAddress={pair} />

          {/* LP signals — derivable only, honest labels */}
          <div className="space-y-1.5 text-xs">
            <div className="text-[10px] uppercase tracking-wider text-gh-subtle">LP signals</div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-gh-muted">LP burn / lock status</span>
              <Badge variant="neutral" size="sm">
                Unknown — no on-chain lock evidence available
              </Badge>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-gh-muted">LP add / remove events</span>
              <span className="text-[10px] text-gh-subtle">
                Not derivable from snapshots — requires indexer
              </span>
            </div>
          </div>

          {data.warnings?.map((w, i) => (
            <p key={i} className="text-[10px] text-gh-amber">⚠ {w}</p>
          ))}
        </div>
      )}
    </TerminalPanel>
  );
}
