'use client';

/**
 * MoversPanel — sortable, virtualized table of movers & new pairs.
 *
 * - Data: /api/market/new?mode=both (shared React Query key ['market:feed'],
 *   scheduler task 'market:feed', 15 s)
 * - @tanstack/react-virtual row virtualization
 * - Sparkline synthesized from 24h/6h/1h/5m changes (approximation)
 * - New rows flash amber (CSS class, per lib/motion guidance)
 * - Click a row → select token for Token Focus
 */

import * as React from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Sparkline } from '@/components/charts/Sparkline';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { TerminalPanel } from '../TerminalPanel';
import { useTerminal } from '../context';
import { useTerminalPoll } from '@/hooks/useTerminalPoll';
import type { TokenData } from '@/lib/types';
import { formatPrice, formatUsd } from '@/lib/format';
import { cn } from '@/lib/cn';

type SortKey = 'skor' | 'harga' | 'priceChange5m' | 'priceChange1h' | 'priceChange24h' | 'liquidity' | 'volume24h';

interface FeedResponse {
  data: TokenData[];
  updatedAt: number;
  source: string;
  stale: boolean;
}

const COLUMNS: { key: SortKey | null; label: string; className: string }[] = [
  { key: null, label: 'Token', className: 'flex-1 min-w-[140px]' },
  { key: 'harga', label: 'Price', className: 'w-20 text-right' },
  { key: 'priceChange5m', label: '5m', className: 'w-16 text-right' },
  { key: 'priceChange1h', label: '1h', className: 'w-16 text-right' },
  { key: 'priceChange24h', label: '24h', className: 'w-16 text-right' },
  { key: 'liquidity', label: 'Liq', className: 'w-20 text-right' },
  { key: 'volume24h', label: 'Vol 24h', className: 'w-20 text-right' },
  { key: 'skor', label: 'Score', className: 'w-14 text-center' },
  { key: null, label: 'Risk', className: 'w-16 text-center' },
];

/** Approximate price path from interval changes (most recent last). */
function sparkPrices(t: TokenData): number[] {
  const p = t.harga || 0;
  const back = (chg: number) => (p === 0 ? 0 : p / (1 + chg / 100));
  return [back(t.priceChange24h), back(t.priceChange6h), back(t.priceChange1h), back(t.priceChange5m), p].filter(
    (v) => Number.isFinite(v) && v > 0,
  );
}

function deltaClass(v: number): string {
  return v >= 0 ? 'text-positive' : 'text-negative';
}

export function MoversPanel() {
  const [expanded, setExpanded] = React.useState(false);
  const [sortKey, setSortKey] = React.useState<SortKey>('skor');
  const [sortAsc, setSortAsc] = React.useState(false);
  const parentRef = React.useRef<HTMLDivElement>(null);
  const { selectToken } = useTerminal();

  const { data, isLoading, isError, paused, setPaused, refresh } =
    useTerminalPoll<FeedResponse>({
      taskKey: 'market:feed',
      queryKey: ['market:feed'],
      url: '/api/market/new?mode=both',
      intervalMs: 15_000,
    });

  const tokens = React.useMemo(() => {
    const list = data?.data ?? [];
    if (sortKey === null) return list;
    const sorted = [...list].sort((a, b) => (a[sortKey] as number) - (b[sortKey] as number));
    return sortAsc ? sorted : sorted.reverse();
  }, [data, sortKey, sortAsc]);

  // Track known addresses — new entries flash amber once.
  const knownRef = React.useRef<Set<string> | null>(null);
  const newEntries = React.useMemo(() => {
    if (knownRef.current === null) {
      // first load — everything is "known", no flash
      knownRef.current = new Set(tokens.map((t) => t.address));
      return new Set<string>();
    }
    const fresh = new Set<string>();
    for (const t of tokens) {
      if (!knownRef.current.has(t.address)) {
        fresh.add(t.address);
        knownRef.current.add(t.address);
      }
    }
    return fresh;
  }, [tokens]);

  const virtualizer = useVirtualizer({
    count: tokens.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    overscan: 8,
  });

  const updatedAt = data?.updatedAt ?? 0;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((a) => !a);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  return (
    <TerminalPanel
      title="Movers & New Pairs"
      source="DexScreener (via /api/market)"
      updatedAt={updatedAt}
      paused={paused}
      onTogglePause={() => setPaused(!paused)}
      onRefresh={refresh}
      expanded={expanded}
      onToggleExpand={() => setExpanded((e) => !e)}
    >
      {/* Column header */}
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-gh-border-subtle bg-gh-surface px-3 py-1.5 text-[10px] uppercase tracking-wider text-gh-subtle">
        {COLUMNS.map((col) => (
          <button
            key={col.label}
            className={cn('truncate text-left hover:text-gh-text', col.className)}
            onClick={() => col.key && toggleSort(col.key)}
            aria-label={col.key ? `Sort by ${col.label}` : col.label}
          >
            {col.label}
            {col.key && sortKey === col.key && (sortAsc ? ' ↑' : ' ↓')}
          </button>
        ))}
      </div>

      {isLoading && !data && (
        <div className="space-y-2 p-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-9" />
          ))}
        </div>
      )}

      {isError && !data && (
        <div className="p-3">
          <ErrorState message="Movers feed unavailable" onRetry={refresh} />
        </div>
      )}

      {!isLoading && !isError && tokens.length === 0 && (
        <EmptyState
          title="No movers found"
          description="No tokens match the current feed. Data refreshes every 15 s while this panel is open."
        />
      )}

      <div ref={parentRef} className="h-full overflow-auto">
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {virtualizer.getVirtualItems().map((row) => {
            const t = tokens[row.index];
            const isNew = newEntries.has(t.address);
            return (
              <div
                key={t.address}
                data-index={row.index}
                ref={virtualizer.measureElement}
                className={cn(
                  'absolute inset-x-0 flex cursor-pointer items-center gap-2 border-b border-gh-border-subtle px-3 py-2 text-xs hover:bg-gh-card-hover',
                  isNew && 'animate-flash-amber',
                )}
                style={{ transform: `translateY(${row.start}px)` }}
                onClick={() => selectToken(t)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') selectToken(t);
                }}
                aria-label={`Focus ${t.simbol}`}
              >
                <div className="flex min-w-[140px] flex-1 items-center gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-gh-text">{t.simbol}</div>
                    <div className="truncate text-[10px] text-gh-subtle">
                      {t.isBoosted && <span className="text-gh-amber">⚡ </span>}
                      {t.nama}
                    </div>
                  </div>
                  <Sparkline prices={sparkPrices(t)} width={64} height={22} />
                </div>
                <div className="w-20 text-right font-mono tabular-nums text-gh-text">
                  {formatPrice(t.harga)}
                </div>
                <div className={cn('w-16 text-right font-mono tabular-nums', deltaClass(t.priceChange5m))}>
                  {t.priceChange5m.toFixed(1)}%
                </div>
                <div className={cn('w-16 text-right font-mono tabular-nums', deltaClass(t.priceChange1h))}>
                  {t.priceChange1h.toFixed(1)}%
                </div>
                <div className={cn('w-16 text-right font-mono tabular-nums', deltaClass(t.priceChange24h))}>
                  {t.priceChange24h.toFixed(1)}%
                </div>
                <div className="w-20 text-right font-mono tabular-nums text-gh-muted">
                  {formatUsd(t.liquidity, { compact: true })}
                </div>
                <div className="w-20 text-right font-mono tabular-nums text-gh-muted">
                  {formatUsd(t.volume24h, { compact: true })}
                </div>
                <div className="flex w-14 justify-center">
                  <ScoreRing score={t.skor} size={32} strokeWidth={3} />
                </div>
                <div className="w-16 text-center">
                  {t.risk ? (
                    <Badge
                      variant={t.risk.score === 'HIGH' ? 'negative' : t.risk.score === 'MEDIUM' ? 'warning' : 'positive'}
                      size="sm"
                    >
                      {t.risk.score}
                    </Badge>
                  ) : (
                    <span className="text-[10px] text-gh-subtle">—</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </TerminalPanel>
  );
}
