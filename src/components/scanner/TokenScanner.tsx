'use client';

import React from 'react';
import type { TokenData, FilterData } from '../../lib/types';
import { TokenCard } from './TokenCard';
import { TokenSkeleton } from './TokenSkeleton';
import { SwapModal } from '../swap/SwapModal';
import { StatCard, Button, EmptyState, ErrorState } from '../ui';
import { PRESETS } from '../../lib/constants';

interface TokenScannerProps {
  tokens: TokenData[];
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
  onRefresh: () => void;
  preset?: string;
  caLoading?: boolean;
}

const labelMap: Partial<Record<keyof FilterData, string>> = {
  liquidityMin: 'Liq min ($)',
  volumeMin: 'Vol min ($)',
  ageMaxJam: 'Umur maks (j)',
  delta1jMin: 'Δ1j min (%)',
  txnMin: 'Txn min',
  mcapMax: 'MCap maks ($)',
  liqMax: 'Liq maks ($)',
};

function detectNarrative(token: TokenData): string {
  const name = token.nama?.toLowerCase() || '';
  const symbol = token.simbol?.toLowerCase() || '';
  if (name.includes('ai') || name.includes('agent') || symbol.includes('ai')) return 'AI Agent';
  if (
    name.includes('cat') ||
    name.includes('dog') ||
    name.includes('pepe') ||
    name.includes('meme') ||
    name.includes('frog')
  )
    return 'Meme Coin';
  if (name.includes('depin') || name.includes('network') || name.includes('node')) return 'DePIN';
  if (name.includes('real') || name.includes('asset') || symbol.includes('rwa')) return 'RWA';
  if (name.includes('game') || name.includes('play') || name.includes('p2e')) return 'Gaming';
  if (name.includes('defi') || name.includes('swap') || name.includes('yield')) return 'DeFi';
  if (name.includes('social') || name.includes('friend')) return 'Social';
  if (name.includes('layer') || name.includes('l2') || name.includes('rollup')) return 'Layer 2';
  if (name.includes('launch') || name.includes('presale') || name.includes('seed'))
    return 'Launchpad';
  return 'New Token';
}

function getTrendingNarrative(tokenList: TokenData[]): string {
  const counts: Record<string, number> = {};
  tokenList.forEach((t) => {
    const n = detectNarrative(t);
    counts[n] = (counts[n] || 0) + 1;
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'New Token';
}

function getUniqueNarratives(tokenList: TokenData[]): { narrative: string; count: number }[] {
  const counts: Record<string, number> = {};
  tokenList.forEach((t) => {
    const n = detectNarrative(t);
    counts[n] = (counts[n] || 0) + 1;
  });
  const sorted = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([narrative, count]) => ({ narrative, count }));
  return [{ narrative: 'all', count: tokenList.length }, ...sorted];
}

const HEADER_HEIGHT = 96;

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
  caLoading,
}) => {
  const [currentPage, setCurrentPage] = React.useState(1);
  const [selectedNarrative, setSelectedNarrative] = React.useState<string>('all');
  const [lastUpdated, setLastUpdated] = React.useState<string>('');
  const tokensPerPage = 21;
  const totalPages = Math.ceil(tokens.length / tokensPerPage);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [tokens.length]);

  React.useEffect(() => {
    if (!loading && tokens.length > 0) {
      const now = new Date();
      setLastUpdated(now.toLocaleTimeString());
    }
  }, [tokens, loading]);

  const updateFilter = (key: keyof FilterData, value: number) => {
    onFilterChange({ ...filter, [key]: value });
  };

  const statItems = [
    { label: 'Total', value: stats.total, accentColor: '#555' },
    { label: 'Gems', value: stats.gems, accentColor: '#f5a623' },
    { label: 'Mid', value: stats.mid, accentColor: '#555' },
    { label: 'Boosted', value: stats.boosted, accentColor: '#5cb85c' },
    { label: 'New (1h)', value: stats.new, accentColor: '#5b9bd5' },
  ];

  const handleResetFilters = () => {
    onFilterChange(PRESETS['gem']);
  };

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
      {/* ── Stats Bar ── */}
      <div className="stats-bar" style={{ marginBottom: 20 }}>
        {statItems.map((s) => (
          <StatCard key={s.label} label={s.label} value={s.value} accentColor={s.accentColor} />
        ))}
      </div>

      {/* ── Search + Export ── */}
      <div style={{ marginBottom: 14 }}>
        <div className="text-gem-subtle text-[10px] uppercase tracking-wider mb-1">
          Search Token
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="Cari nama, simbol, address, atau paste CA..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full bg-gem-surface text-gem-text text-[12px] py-1.5 pl-9 pr-3"
              style={{
                border: `1px solid ${caLoading ? '#f5a623' : '#444'}`,
                outline: 'none',
                transition: 'border-color 0.2s',
              }}
            />
            <span
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs"
              style={{ color: caLoading ? '#f5a623' : '#555' }}
            >
              {caLoading ? '...' : 'S'}
            </span>
            {caLoading && (
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gem-amber text-[10px]">
                Fetching CA...
              </span>
            )}
          </div>
          <Button onClick={onExport} variant="secondary" size="sm" aria-label="Export tokens">
            Export
          </Button>
          <Button onClick={onRefresh} variant="ghost" size="icon-sm" aria-label="Refresh">
            ↻
          </Button>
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
        className="bg-gem-surface border border-gem-border-subtle mb-4"
        style={{ borderTop: '2px solid #555', padding: '12px 14px' }}
      >
        <div className="flex justify-between items-center mb-3 border-b border-gem-border-subtle pb-2">
          <div className="text-gem-subtle text-[10px] uppercase tracking-wider">
            Anti-Rug Risk Filter
          </div>
          <div className="flex gap-1">
            {(['ALL', 'LOW', 'MEDIUM', 'HIGH'] as const).map((level) => (
              <button
                key={level}
                onClick={() => onFilterChange({ ...filter, riskLevel: level })}
                className="text-[10px] font-bold px-2.5 py-1 cursor-pointer transition-colors"
                style={{
                  background: filter.riskLevel === level ? '#333' : '#1a1a1a',
                  border: `1px solid ${filter.riskLevel === level ? '#555' : '#333'}`,
                  color:
                    filter.riskLevel === level
                      ? level === 'HIGH'
                        ? '#ef4444'
                        : level === 'MEDIUM'
                          ? '#f59e0b'
                          : level === 'LOW'
                            ? '#22c55e'
                            : '#fff'
                      : '#777',
                  borderRadius: 2,
                }}
              >
                {level === 'ALL' ? 'SEMUA' : level}
              </button>
            ))}
          </div>
        </div>

        <div className="text-gem-subtle text-[10px] uppercase tracking-wider mb-2">
          Numeric Filters
        </div>
        <div className="filter-inputs">
          {(Object.entries(labelMap) as [keyof FilterData, string][]).map(([key, label]) => (
            <div key={key}>
              <div className="text-[10px] text-gem-subtle mb-1 whitespace-nowrap overflow-hidden text-ellipsis">
                {label}
              </div>
              <input
                type="number"
                value={filter[key] as number}
                onChange={(e) => updateFilter(key, parseFloat(e.target.value) || 0)}
                className="w-full text-gem-text text-[12px] px-1.5 py-1"
                style={{
                  background: '#111',
                  border: '1px solid #444',
                  fontFamily: 'monospace',
                  outline: 'none',
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* ── Narrative Panel ── */}
      {preset === 'narrative' && tokens.length > 0 && (
        <div
          className="bg-gem-surface border border-gem-border-subtle mb-4"
          style={{ borderTop: '2px solid #f5a623', padding: '12px 14px' }}
        >
          <div className="text-gem-subtle text-[10px] uppercase tracking-wider mb-2">
            Narrative Detection
          </div>

          <div
            className="flex items-center gap-3 flex-wrap mb-3 px-3 py-2 rounded-lg"
            style={{ background: '#2a1a0a', border: '1px solid #f5a623' }}
          >
            <span className="text-gem-amber text-xs font-bold">Trending:</span>
            <span className="text-gem-text text-[13px] font-mono">
              {getTrendingNarrative(tokens)}
            </span>
            <span className="text-gem-subtle text-[10px]">
              {tokens.filter((t) => detectNarrative(t) === getTrendingNarrative(tokens)).length}{' '}
              tokens
            </span>
          </div>

          <div className="mb-3">
            <div className="text-gem-subtle text-[10px] mb-2">Filter by Narrative:</div>
            <div className="flex gap-2 flex-wrap">
              {getUniqueNarratives(tokens).map(({ narrative, count }) => (
                <button
                  key={narrative}
                  onClick={() => {
                    setSelectedNarrative(narrative);
                    setCurrentPage(1);
                  }}
                  className="text-[11px] font-bold px-3 py-1 rounded-full cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                  style={{
                    background: selectedNarrative === narrative ? '#f5a623' : '#2a2a2a',
                    border: `1px solid ${selectedNarrative === narrative ? '#f5a623' : '#444'}`,
                    color: selectedNarrative === narrative ? '#1a1a1a' : '#e8e8e8',
                  }}
                >
                  {narrative === 'all' ? 'All' : narrative}
                  <span
                    className="rounded-xl px-1.5 text-[9px]"
                    style={{
                      background: selectedNarrative === narrative ? '#1a1a1a' : '#444',
                      color: selectedNarrative === narrative ? '#f5a623' : '#aaa',
                    }}
                  >
                    {count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div
            className="flex items-center gap-2 px-3 py-2 rounded"
            style={{ background: '#0a2a1a', border: '1px solid #22c55e44' }}
          >
            <span className="text-green-400 text-base">[!]</span>
            <div>
              <span className="text-green-400 text-[11px] font-bold">NEW BORN DETECTED!</span>
              <span className="text-gem-subtle text-[10px] ml-2">
                {tokens.filter((t) => t.ageHours < 1).length} tokens launched in last hour
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ── Result summary ── */}
      {!loading && tokens.length > 0 && (
        <div className="flex items-center gap-2.5 mb-3">
          <span className="text-gem-subtle text-[12px]">
            Ditemukan&nbsp;
            <strong className="text-gem-green">{tokens.length}</strong>
            &nbsp;token potensial
          </span>
          {lastUpdated && (
            <span className="text-gem-subtle text-[10px]">· Last updated: {lastUpdated}</span>
          )}
          <div className="flex-1 h-px bg-gem-card-hover" />
        </div>
      )}

      {/* ── Loading skeletons ── */}
      {loading && (
        <>
          <div className="text-gem-muted text-xs text-center mb-3">Scanning Solana for gems...</div>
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
          icon="◎"
          title="No tokens found"
          description="Adjust filters or wait for next scan. Try loosening filters or switching scan mode."
          action={
            <Button variant="secondary" size="sm" onClick={handleResetFilters} aria-label="Reset filters">
              Reset Filters
            </Button>
          }
        />
      )}

      {/* ── Token Grid ── */}
      {!loading && tokens.length > 0 && (
        <>
          <div className="token-grid">
            {(preset === 'narrative' && selectedNarrative !== 'all'
              ? tokens.filter((t) => detectNarrative(t) === selectedNarrative)
              : tokens
            )
              .slice((currentPage - 1) * tokensPerPage, currentPage * tokensPerPage)
              .map((token) => (
                <TokenCard key={token.address} token={token} onSwap={() => onSwapOpen(token)} />
              ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2">
              <Button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                variant="secondary"
                size="sm"
                aria-label="Previous page"
              >
                Prev
              </Button>
              <span className="text-gh-subtle text-xs">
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
