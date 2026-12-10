'use client';

/**
 * TokenFocusPanel — focused token: candle chart, liquidity chart, buy/sell bar.
 * Data: /api/market/token/{addr} (React Query key ['market:token', addr]).
 * EmptyState when no token is selected.
 */

import * as React from 'react';
import dynamic from 'next/dynamic';
import { BuySellBar } from '@/components/charts/BuySellBar';
import { TerminalPanel } from '../TerminalPanel';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { ChartSkeleton } from '@/components/charts/ChartSkeleton';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { useTerminal } from '../context';
import { useTerminalPoll } from '@/hooks/useTerminalPoll';
import type { TokenData } from '@/lib/types';
import { formatPrice, formatUsd } from '@/lib/format';

interface TokenResponse {
  token: TokenData;
  marketData: Record<string, unknown>;
  updatedAt: number;
}

const CandleChart = dynamic(
  () => import('@/components/charts/CandleChart').then((m) => m.CandleChart),
  { ssr: false, loading: () => <ChartSkeleton height={240} /> },
);
const LiquidityChart = dynamic(
  () => import('@/components/charts/LiquidityChart').then((m) => m.LiquidityChart),
  { ssr: false, loading: () => <ChartSkeleton height={140} /> },
);

export function TokenFocusPanel() {
  const [expanded, setExpanded] = React.useState(false);
  const { selectedToken } = useTerminal();
  const address = selectedToken?.address ?? '';

  const { data, isLoading, isError, refetch, paused, setPaused } = useTerminalPoll<TokenResponse>({
    taskKey: `market:token:${address}`,
    queryKey: ['market:token', address],
    url: `/api/market/token/${encodeURIComponent(address)}`,
    intervalMs: 20_000,
    enabled: address !== '',
  });

  const token = data?.token ?? selectedToken;
  const updatedAt = data?.updatedAt ?? 0;

  return (
    <TerminalPanel
      title="Token Focus"
      source="GeckoTerminal + DexScreener"
      updatedAt={address ? updatedAt || Date.now() : 0}
      paused={address ? paused : false}
      onTogglePause={() => address && setPaused(!paused)}
      onRefresh={() => void refetch()}
      expanded={expanded}
      onToggleExpand={() => setExpanded((e) => !e)}
    >
      {!address && (
        <EmptyState
          title="Select a token to focus"
          description="Click any row in Movers, or use the command bar (Ctrl+K) to pick a token."
        />
      )}

      {address && isLoading && (
        <div className="space-y-3 p-3">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton variant="rect" className="h-[240px]" />
        </div>
      )}

      {address && isError && !token && (
        <div className="p-3">
          <ErrorState message="Token data unavailable" onRetry={() => void refetch()} />
        </div>
      )}

      {address && token && (
        <div className="space-y-3 p-3">
          {/* Stats row */}
          <div className="flex items-baseline gap-4">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-gh-subtle">
                {token.simbol} price
              </div>
              <div className="text-lg font-mono font-bold text-gh-text">
                <AnimatedNumber value={token.harga} format={formatPrice} />
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-gh-subtle">Liquidity</div>
              <div className="text-sm font-mono text-gh-muted">
                <AnimatedNumber value={token.liquidity} format={(v) => formatUsd(v, { compact: true })} />
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-gh-subtle">Volume 24h</div>
              <div className="text-sm font-mono text-gh-muted">
                <AnimatedNumber value={token.volume24h} format={(v) => formatUsd(v, { compact: true })} />
              </div>
            </div>
          </div>

          {/* Candle chart */}
          {token.pairAddress ? (
            <CandleChart pairAddress={token.pairAddress} initialTimeframe="15m" />
          ) : (
            <p className="text-xs text-gh-muted">Pair address unavailable — no chart.</p>
          )}

          {/* Liquidity */}
          {token.pairAddress ? <LiquidityChart pairAddress={token.pairAddress} /> : null}

          {/* Buy/sell pressure */}
          <div>
            <div className="mb-1 text-[10px] uppercase tracking-wider text-gh-subtle">
              Buy/sell (24h)
            </div>
            <BuySellBar buys={token.buys24h ?? 0} sells={token.sells24h ?? 0} />
          </div>
        </div>
      )}
    </TerminalPanel>
  );
}
