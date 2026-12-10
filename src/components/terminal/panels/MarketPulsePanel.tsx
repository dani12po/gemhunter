'use client';

/**
 * MarketPulsePanel — tokens scanned, top gainer/loser, top narrative, buy/sell ratio.
 * Data: /api/market/summary (15 s poll).
 */

import * as React from 'react';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { BuySellBar } from '@/components/charts/BuySellBar';
import { TerminalPanel } from '../TerminalPanel';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { useTerminalPoll } from '@/hooks/useTerminalPoll';

interface MarketSummaryData {
  tokensScanned: number;
  topGainerSymbol: string;
  topGainerPercent: number;
  topLoserSymbol?: string;
  topLoserPercent?: number;
  buys24h?: number;
  sells24h?: number;
  topNarrative: string;
  updatedAt: number;
}

interface SummaryResponse {
  data: MarketSummaryData | null;
  updatedAt: number;
  source: string;
  stale: boolean;
}

export function MarketPulsePanel() {
  const [expanded, setExpanded] = React.useState(false);

  const { data, isLoading, isError, paused, setPaused, refresh } =
    useTerminalPoll<SummaryResponse>({
      taskKey: 'market:summary',
      queryKey: ['market:summary'],
      url: '/api/market/summary',
      intervalMs: 15_000,
    });

  const updatedAt = data?.updatedAt ?? 0;
  const summary = data?.data;

  return (
    <TerminalPanel
      title="Market Pulse"
      source="DexScreener (via /api/market)"
      updatedAt={updatedAt}
      paused={paused}
      onTogglePause={() => setPaused(!paused)}
      onRefresh={refresh}
      expanded={expanded}
      onToggleExpand={() => setExpanded((e) => !e)}
    >
      {isLoading && !data && (
        <div className="p-4 space-y-3">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-6 w-20" />
        </div>
      )}

      {isError && !summary && (
        <div className="p-4">
          <ErrorState message="Market summary unavailable" onRetry={refresh} />
        </div>
      )}

      {!summary && !isLoading && !isError && (
        <div className="p-4 text-xs text-gh-muted">No data available yet.</div>
      )}

      {summary && (
        <div className="grid grid-cols-2 gap-px border-gh-border-subtle bg-gh-border-subtle">
          {/* Tokens Scanned */}
          <div className="bg-gh-surface p-3">
            <div className="text-[10px] uppercase tracking-wider text-gh-subtle">Tokens scanned</div>
            <div className="text-xl font-mono font-bold text-gh-text">
              <AnimatedNumber value={summary.tokensScanned} />
            </div>
          </div>

          {/* Top Gainer */}
          <div className="bg-gh-surface p-3">
            <div className="text-[10px] uppercase tracking-wider text-gh-subtle">Top gainer (1h)</div>
            <div className="font-mono font-semibold">
              <span className="text-sm text-gh-text">{summary.topGainerSymbol || '—'}</span>{' '}
              {summary.topGainerPercent != null && (
                <AnimatedNumber
                  value={summary.topGainerPercent}
                  format={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`}
                  className="text-sm text-positive"
                />
              )}
            </div>
          </div>

          {/* Top Loser */}
          <div className="bg-gh-surface p-3">
            <div className="text-[10px] uppercase tracking-wider text-gh-subtle">Top loser (1h)</div>
            <div className="font-mono font-semibold">
              <span className="text-sm text-gh-text">{summary.topLoserSymbol || '—'}</span>{' '}
              {summary.topLoserPercent != null && (
                <AnimatedNumber
                  value={summary.topLoserPercent}
                  format={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`}
                  className="text-sm text-negative"
                />
              )}
            </div>
          </div>

          {/* Top Narrative */}
          <div className="bg-gh-surface p-3">
            <div className="text-[10px] uppercase tracking-wider text-gh-subtle">Hot narrative</div>
            <div className="text-sm font-semibold text-accent truncate">
              {summary.topNarrative || '—'}
            </div>
          </div>

          {/* Buy/Sell Ratio (optional — not always in summary) */}
          {(summary.buys24h != null || summary.sells24h != null) && (
            <div className="bg-gh-surface p-3">
              <div className="text-[10px] uppercase tracking-wider text-gh-subtle mb-1">
                Buy/sell pressure
              </div>
              <BuySellBar
                buys={summary.buys24h ?? 0}
                sells={summary.sells24h ?? 0}
              />
            </div>
          )}
          {!(summary.buys24h != null || summary.sells24h != null) && (
            <div className="bg-gh-surface p-3">
              <div className="text-[10px] uppercase tracking-wider text-gh-subtle">Buy/sell ratio</div>
              <div className="text-xs text-gh-muted mt-1">Not available in summary</div>
            </div>
          )}
        </div>
      )}

      {data?.stale && (
        <div className="px-3 pb-2 text-[10px] text-gh-amber">⚠ Stale data</div>
      )}
    </TerminalPanel>
  );
}
