'use client';

import React from 'react';
import { Search, RefreshCw } from 'lucide-react';
import type { TokenData, FilterData } from '../../lib/types';
import { TokenCard } from './TokenCard';
import { TokenSkeleton } from './TokenSkeleton';
import { SwapModal } from '../swap/SwapModal';
import { Stat, Button, EmptyState, ErrorState } from '../ui';
import { PRESETS } from '../../lib/constants';
import { classifyNarrative } from '../../lib/narrative';
import { SCANNER_CONTENT as T } from '../../content/scanner';

interface TokenScannerProps {
  tokens: TokenData[];
  allTokens?: TokenData[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filter: FilterData;
  onFilterChange: (f: FilterData) => void;
  onSwapOpen: (token: TokenData | null) => void;
  swapToken: TokenData | null | undefined;
  onSwapClose: () => void;
  stats: { total: number; gems: number; mid: number; boosted: number; new: number };
  onExport: () => void;
  onRefresh: () => void | Promise<void>;
  preset?: string;
  onPresetChange?: (p: string) => void;
  scanMode?: string;
  onScanModeChange?: (m: 'latest' | 'boosted' | 'both') => void;
  caLoading?: boolean;
  watchlist?: string[];
  onToggleWatch?: (address: string) => void;
  isWatched?: (address: string) => boolean;
  dataUpdatedAt?: number;
}

const labelMap: Partial<Record<keyof FilterData, string>> = {
  liquidityMin: T.filterLiqMin,
  volumeMin: T.filterVolMin,
  ageMaxJam: T.filterAgeMax,
  delta1jMin: T.filterDelta1h,
  txnMin: T.filterTxnMin,
  mcapMax: T.filterMcapMax,
  liqMax: T.filterLiqMax,
};

const RISK_LEVEL_CLASS: Record<string, string> = {
  ALL: 'text-gh-text',
  LOW: 'text-positive',
  MEDIUM: 'text-accent',
  HIGH: 'text-negative',
};

function getTrendingNarrative(tokenList: TokenData[]): string {
  const counts: Record<string, number> = {};
  tokenList.forEach((t) => {
    const n = classifyNarrative({ name: t.nama, symbol: t.simbol });
    counts[n.label] = (counts[n.label] || 0) + 1;
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Uncategorized';
}

function getUniqueNarratives(tokenList: TokenData[]): { narrative: string; count: number }[] {
  const counts: Record<string, number> = {};
  tokenList.forEach((t) => {
    const n = classifyNarrative({ name: t.nama, symbol: t.simbol });
    counts[n.label] = (counts[n.label] || 0) + 1;
  });
  const sorted = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([narrative, count]) => ({ narrative, count }));
  return [{ narrative: 'all', count: tokenList.length }, ...sorted];
}

const PRESETS_LIST = ['gem', 'safe', 'degen', 'narrative', 'custom'];

export const TokenScanner: React.FC<TokenScannerProps> = ({
  tokens,
  loading,
  error,
  searchQuery,
  onSearchChange,
  filter,
  onFilterChange,
  onSwapOpen,
  swapToken,
  onSwapClose,
  stats,
  onExport,
  onRefresh,
  preset,
  onPresetChange,
  scanMode,
  onScanModeChange,
  caLoading,
  onToggleWatch,
  isWatched,
  dataUpdatedAt,
}) => {
  const [currentPage, setCurrentPage] = React.useState(1);
  const [selectedNarrative, setSelectedNarrative] = React.useState<string>('all');
  const tokensPerPage = 21;

  React.useEffect(() => {
    setCurrentPage(1);
  }, [tokens.length]);

  const updateFilter = (key: keyof FilterData, value: number) => {
    onFilterChange({ ...filter, [key]: value });
  };

  const handleResetFilters = () => {
    onFilterChange(PRESETS['gem'] as FilterData);
  };

  // Compute top narrative from displayed tokens
  const topNarrative = tokens.length > 0 ? getTrendingNarrative(tokens) : 'Uncategorized';

  const statItems = [
    { label: T.statTokens, value: String(stats.total) },
    { label: T.statGems, value: String(stats.gems) },
    { label: T.statBoosted, value: String(stats.boosted) },
    { label: T.statTopNarrative, value: topNarrative },
  ];

  // Updated time indicator
  const updatedLabel = dataUpdatedAt
    ? T.updatedAgo(Math.round((Date.now() - dataUpdatedAt) / 1000))
    : '';

  const totalPages = Math.ceil(tokens.length / tokensPerPage);

  return (
    <div className="bg-gh-bg text-gh-text text-[13px]">
      {/* ── Toolbar ── */}
      <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-gh-border-subtle pb-3">
        {/* Scan mode segmented control */}
        {onScanModeChange && (
          <div className="flex overflow-hidden rounded border border-gh-border">
            {(['latest', 'boosted', 'both'] as const).map((m) => (
              <button
                key={m}
                onClick={() => onScanModeChange(m)}
                className={`cursor-pointer px-3 py-1.5 text-xs transition-colors ${
                  scanMode === m
                    ? 'bg-gh-amber font-semibold text-gh-bg'
                    : 'bg-gh-surface text-gh-muted hover:text-gh-text'
                }`}
                aria-pressed={scanMode === m}
              >
                {m === 'latest' ? T.modeLatest : m === 'boosted' ? T.modeBoosted : T.modeBoth}
              </button>
            ))}
          </div>
        )}

        {/* Preset tabs */}
        {onPresetChange && (
          <div className="flex flex-wrap gap-1">
            {PRESETS_LIST.map((p) => (
              <button
                key={p}
                onClick={() => onPresetChange(p)}
                className={`rounded border px-2.5 py-1 text-xs transition-colors ${
                  preset === p
                    ? 'border-gh-amber bg-gh-amber font-semibold text-gh-bg'
                    : 'border-gh-border bg-gh-raised text-gh-muted hover:text-gh-text'
                }`}
                aria-pressed={preset === p}
              >
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1" />

        {/* Updated indicator */}
        {updatedLabel && <span className="text-[11px] text-gh-subtle">{updatedLabel}</span>}

        {/* Export + Refresh */}
        <Button onClick={onExport} variant="secondary" size="sm" aria-label={T.exportCsv}>
          {T.exportCsv}
        </Button>
        <Button onClick={onRefresh} variant="ghost" size="icon-sm" aria-label={T.refresh}>
          <RefreshCw size={14} aria-hidden />
        </Button>
      </div>

      {/* ── Stats Bar ── */}
      <div className="mb-5 grid grid-cols-2 gap-2 md:grid-cols-4">
        {statItems.map((s) => (
          <Stat key={s.label} label={s.label} value={s.value} />
        ))}
      </div>

      {/* ── Search ── */}
      <div className="mb-3.5">
        <div className="relative">
          <input
            type="text"
            placeholder={T.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full rounded-md border border-gh-border bg-gh-surface py-2 pl-9 pr-3 text-[12px] text-gh-text transition-colors focus:border-gh-amber focus:outline-none"
          />
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gh-subtle">
            <Search size={14} aria-hidden />
          </span>
          {caLoading && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-gh-amber">
              {T.searchFetchingCA}
            </span>
          )}
        </div>
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="mb-3">
          <ErrorState message={error} onRetry={onRefresh} />
        </div>
      )}

      {/* ── Filter Panel ── */}
      <div className="mb-4 rounded-lg border border-gh-border-subtle bg-gh-surface px-3.5 py-3">
        <div className="mb-3 flex items-center justify-between border-b border-gh-border-subtle pb-2">
          <div className="text-[11px] uppercase tracking-wider text-gh-muted">
            {T.filterRisk}
          </div>
          <div className="flex gap-1">
            {(['ALL', 'LOW', 'MEDIUM', 'HIGH'] as const).map((level) => (
              <button
                key={level}
                onClick={() => onFilterChange({ ...filter, riskLevel: level })}
                className={`cursor-pointer rounded border px-2.5 py-1 text-[10px] font-bold transition-colors ${
                  filter.riskLevel === level
                    ? 'border-gh-border bg-gh-raised'
                    : 'border-gh-border-subtle bg-gh-bg'
                } ${filter.riskLevel === level ? RISK_LEVEL_CLASS[level] : 'text-gh-subtle'}`}
                aria-pressed={filter.riskLevel === level}
              >
                {level === 'ALL' ? T.filterRiskAll : level}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
          {(Object.entries(labelMap) as [keyof FilterData, string][]).map(([key, label]) => (
            <div key={key}>
              <div className="mb-1 overflow-hidden text-ellipsis whitespace-nowrap text-[11px] text-gh-muted">
                {label}
              </div>
              <input
                type="number"
                value={filter[key] as number}
                onChange={(e) => updateFilter(key, parseFloat(e.target.value) || 0)}
                className="w-full rounded border border-gh-border bg-gh-bg px-1.5 py-1 font-mono text-[12px] text-gh-text focus:border-gh-amber focus:outline-none"
              />
            </div>
          ))}
        </div>

        <div className="mt-3 flex justify-end">
          <Button variant="ghost" size="sm" onClick={handleResetFilters} aria-label={T.filterReset}>
            {T.filterReset}
          </Button>
        </div>
      </div>

      {/* ── Narrative panel (preset=narrative only) ── */}
      {preset === 'narrative' && tokens.length > 0 && (
        <div className="mb-4 rounded-lg border border-gh-border-subtle bg-gh-surface px-3.5 py-3">
          <div className="mb-2 text-[11px] uppercase tracking-wider text-gh-muted">
            Narrative Detection
          </div>
          <div className="flex flex-wrap gap-2">
            {getUniqueNarratives(tokens).map(({ narrative, count }) => (
              <button
                key={narrative}
                onClick={() => {
                  setSelectedNarrative(narrative);
                  setCurrentPage(1);
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${
                  selectedNarrative === narrative
                    ? 'border-gh-amber bg-gh-amber text-gh-bg'
                    : 'border-gh-border bg-gh-raised text-gh-text hover:border-gh-muted'
                }`}
              >
                {narrative === 'all' ? 'All' : narrative}
                <span
                  className={`rounded-xl px-1.5 text-[9px] ${
                    selectedNarrative === narrative ? 'bg-gh-bg text-gh-amber' : 'bg-gh-bg text-gh-muted'
                  }`}
                >
                  {count}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Result summary ── */}
      {!loading && tokens.length > 0 && (
        <div className="mb-3 flex items-center gap-2.5">
          <span className="text-[12px] text-gh-muted">
            <strong className="text-positive">{tokens.length}</strong> tokens
          </span>
          <div className="h-px flex-1 bg-gh-card-hover" />
        </div>
      )}

      {/* ── Loading skeletons ── */}
      {loading && (
        <>
          <div className="mb-3 text-center text-xs text-gh-muted">{T.loadingText}</div>
          <div className="mb-2 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
            {[...Array(6)].map((_, i) => (
              <TokenSkeleton key={i} />
            ))}
          </div>
        </>
      )}

      {/* ── Empty state ── */}
      {!loading && tokens.length === 0 && (
        <EmptyState
          title={T.emptyTitle}
          description={T.emptyDescription}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={handleResetFilters}
              aria-label={T.emptyAction}
            >
              {T.emptyAction}
            </Button>
          }
        />
      )}

      {/* ── Token grid ── */}
      {!loading && tokens.length > 0 && (
        <>
          <div className="mb-2 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
            {(preset === 'narrative' && selectedNarrative !== 'all'
              ? tokens.filter(
                  (t) =>
                    classifyNarrative({ name: t.nama, symbol: t.simbol }).label ===
                    selectedNarrative,
                )
              : tokens
            )
              .slice((currentPage - 1) * tokensPerPage, currentPage * tokensPerPage)
              .map((token) => (
                <TokenCard
                  key={token.address}
                  token={token}
                  onSwap={() => onSwapOpen(token)}
                  onToggleWatch={onToggleWatch ? () => onToggleWatch(token.address) : undefined}
                  watched={isWatched ? isWatched(token.address) : false}
                />
              ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                variant="secondary"
                size="sm"
                aria-label="Previous page"
              >
                Prev
              </Button>
              <span className="text-xs text-gh-muted">
                {currentPage} / {totalPages}
              </span>
              <Button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                variant="secondary"
                size="sm"
                aria-label="Next page"
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}

      {/* ── Swap Modal ── */}
      {swapToken !== undefined && (
        <SwapModal key={swapToken?.address || 'general'} token={swapToken} onClose={onSwapClose} />
      )}
    </div>
  );
};
