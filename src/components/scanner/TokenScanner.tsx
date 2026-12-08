'use client';

import React from 'react';
import type { TokenData, FilterData } from '../../lib/types';
import { TokenCard } from './TokenCard';
import { TokenSkeleton } from './TokenSkeleton';
import { SwapModal } from '../swap/SwapModal';
import { StatCard, Button, EmptyState, ErrorState } from '../ui';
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
  onRefresh: () => void | Promise<void>;  preset?: string;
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

const HEADER_HEIGHT = 96;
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
    { label: T.statTokens, value: stats.total },
    { label: T.statGems, value: stats.gems },
    { label: T.statBoosted, value: stats.boosted },
    { label: T.statTopNarrative, value: topNarrative },
  ];

  // Updated time indicator
  const updatedLabel = dataUpdatedAt
    ? T.updatedAgo(Math.round((Date.now() - dataUpdatedAt) / 1000))
    : '';

  const totalPages = Math.ceil(tokens.length / tokensPerPage);

  return (
    <div
      className="bg-gem-bg text-gem-text"
      style={{
        paddingTop: HEADER_HEIGHT,
        paddingBottom: 60,
        maxWidth: 1280,
        margin: '0 auto',
        padding: `${HEADER_HEIGHT}px 16px 60px`,
        fontSize: 13,
      }}
    >
      {/* ── Toolbar ── */}
      <div className="flex flex-wrap items-center gap-2 mb-4 pb-3 border-b border-gem-border-subtle">
        {/* Scan mode segmented control */}
        {onScanModeChange && (
          <div className="flex rounded overflow-hidden border border-gem-border">
            {(['latest', 'boosted', 'both'] as const).map((m) => (
              <button
                key={m}
                onClick={() => onScanModeChange(m)}
                className={`text-xs px-3 py-1.5 cursor-pointer transition-colors ${
                  scanMode === m
                    ? 'bg-gem-amber text-gem-bg font-semibold'
                    : 'bg-gem-surface text-gem-muted hover:text-gem-text'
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
          <div className="flex gap-1 flex-wrap">
            {PRESETS_LIST.map((p) => (
              <button
                key={p}
                onClick={() => onPresetChange(p)}
                className={`text-xs px-2.5 py-1 rounded border transition-colors ${
                  preset === p
                    ? 'bg-gem-amber text-gem-bg border-gem-amber font-semibold'
                    : 'bg-gem-raised text-gem-muted border-gem-border hover:text-gem-text'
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
        {updatedLabel && (
          <span className="text-gem-subtle text-[11px]">{updatedLabel}</span>
        )}

        {/* Export + Refresh */}
        <Button onClick={onExport} variant="secondary" size="sm" aria-label={T.exportCsv}>
          {T.exportCsv}
        </Button>
        <Button onClick={onRefresh} variant="ghost" size="icon-sm" aria-label={T.refresh}>
          ↻
        </Button>
      </div>

      {/* ── Stats Bar ── */}
      <div className="stats-bar" style={{ marginBottom: 20 }}>
        {statItems.map((s) => (
          <StatCard key={s.label} label={s.label} value={s.value} />
        ))}
      </div>

      {/* ── Search ── */}
      <div style={{ marginBottom: 14 }}>
        <div className="relative">
          <input
            type="text"
            placeholder={T.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full bg-gem-surface text-gem-text text-[12px] py-2 pl-9 pr-3 rounded-md border border-gem-border focus:border-gem-amber focus:outline-none transition-colors"
          />
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gem-subtle text-xs">
            {caLoading ? '…' : '⌕'}
          </span>
          {caLoading && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gem-amber text-[11px]">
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
      <div
        className="bg-gem-surface border border-gem-border-subtle mb-4 rounded-lg"
        style={{ padding: '12px 14px' }}
      >
        <div className="flex justify-between items-center mb-3 border-b border-gem-border-subtle pb-2">
          <div className="text-gem-muted text-[11px] uppercase tracking-wider">
            {T.filterRisk}
          </div>
          <div className="flex gap-1">
            {(['ALL', 'LOW', 'MEDIUM', 'HIGH'] as const).map((level) => (
              <button
                key={level}
                onClick={() => onFilterChange({ ...filter, riskLevel: level })}
                className={`text-[10px] font-bold px-2.5 py-1 cursor-pointer transition-colors rounded ${
                  filter.riskLevel === level
                    ? 'bg-gem-raised border-gem-border'
                    : 'bg-gem-bg border-gem-border-subtle'
                } border`}
                style={{
                  color:
                    filter.riskLevel === level
                      ? level === 'HIGH'
                        ? 'var(--gh-red)'
                        : level === 'MEDIUM'
                          ? 'var(--gh-amber)'
                          : level === 'LOW'
                            ? 'var(--gh-green)'
                            : 'var(--gh-text)'
                      : 'var(--gh-subtle)',
                }}
                aria-pressed={filter.riskLevel === level}
              >
                {level === 'ALL' ? T.filterRiskAll : level}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-inputs">
          {(Object.entries(labelMap) as [keyof FilterData, string][]).map(([key, label]) => (
            <div key={key}>
              <div className="text-[11px] text-gem-muted mb-1 whitespace-nowrap overflow-hidden text-ellipsis">
                {label}
              </div>
              <input
                type="number"
                value={filter[key] as number}
                onChange={(e) => updateFilter(key, parseFloat(e.target.value) || 0)}
                className="w-full text-gem-text text-[12px] px-1.5 py-1 rounded bg-gem-bg border border-gem-border focus:border-gem-amber focus:outline-none font-mono"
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
        <div className="bg-gem-surface border border-gem-border-subtle mb-4 rounded-lg" style={{ padding: '12px 14px' }}>
          <div className="text-gem-muted text-[11px] uppercase tracking-wider mb-2">
            Narrative Detection
          </div>
          <div className="flex gap-2 flex-wrap">
            {getUniqueNarratives(tokens).map(({ narrative, count }) => (
              <button
                key={narrative}
                onClick={() => {
                  setSelectedNarrative(narrative);
                  setCurrentPage(1);
                }}
                className={`text-[11px] font-bold px-3 py-1 rounded-full cursor-pointer inline-flex items-center gap-1.5 transition-colors border ${
                  selectedNarrative === narrative
                    ? 'bg-gem-amber text-gem-bg border-gem-amber'
                    : 'bg-gem-raised text-gem-text border-gem-border hover:border-gem-muted'
                }`}
              >
                {narrative === 'all' ? 'All' : narrative}
                <span className={`rounded-xl px-1.5 text-[9px] ${selectedNarrative === narrative ? 'bg-gem-bg text-gem-amber' : 'bg-gem-bg text-gem-muted'}`}>
                  {count}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Result summary ── */}
      {!loading && tokens.length > 0 && (
        <div className="flex items-center gap-2.5 mb-3">
          <span className="text-gem-muted text-[12px]">
            <strong className="text-gem-green">{tokens.length}</strong> tokens
          </span>
          <div className="flex-1 h-px bg-gem-card-hover" />
        </div>
      )}

      {/* ── Loading skeletons ── */}
      {loading && (
        <>
          <div className="text-gem-muted text-xs text-center mb-3">{T.loadingText}</div>
          <div className="token-grid">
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
            <Button variant="secondary" size="sm" onClick={handleResetFilters} aria-label={T.emptyAction}>
              {T.emptyAction}
            </Button>
          }
        />
      )}

      {/* ── Token grid ── */}
      {!loading && tokens.length > 0 && (
        <>
          <div className="token-grid">
            {(preset === 'narrative' && selectedNarrative !== 'all'
              ? tokens.filter((t) => classifyNarrative({ name: t.nama, symbol: t.simbol }).label === selectedNarrative)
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
            <div className="flex justify-center items-center gap-2 mt-4">
              <Button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                variant="secondary"
                size="sm"
                aria-label="Previous page"
              >
                Prev
              </Button>
              <span className="text-gem-muted text-xs">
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
