'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/ui';
import { SCANNER_CONTENT as T } from '@/content/scanner';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { TokenScanner } from '@/components/scanner/TokenScanner';
import { useScanner } from '@/hooks/useScanner';
import type { TokenData } from '@/lib/types';

/**
 * Scanner page — public, no wallet required (GH-F04 fix).
 * Wallet is only needed for the Swap action inside TokenScanner.
 */
export default function ScannerPage() {
  const {
    tokens,
    allTokens,
    loading,
    error,
    searchQuery,
    setSearchQuery,
    filter,
    setFilter,
    preset,
    setPresetValue,
    scanMode,
    setScanMode,
    stats,
    exportCSV,
    scanToken,
    caLoading,
    watchlist,
    toggleWatchlist,
    isWatched,
    dataUpdatedAt,
  } = useScanner();

  const [swapToken, setSwapToken] = useState<TokenData | null | undefined>(undefined);

  return (
    <ErrorBoundary>
      <PageHeader title={T.pageTitle} subtitle={T.pageSubtitle} />
      <p className="mb-4 text-xs text-gh-muted">
        GEM HUNTER provides market data and analysis tools, not financial advice. Crypto assets are highly volatile.
      </p>
      <TokenScanner
        tokens={tokens}
        allTokens={allTokens}
        loading={loading}
        error={error}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filter={filter}
        onFilterChange={setFilter}
        onSwapOpen={(token) => setSwapToken(token)}
        swapToken={swapToken}
        onSwapClose={() => setSwapToken(undefined)}
        stats={stats}
        onExport={exportCSV}
        onRefresh={scanToken}
        preset={preset}
        onPresetChange={setPresetValue}
        scanMode={scanMode}
        onScanModeChange={setScanMode}
        caLoading={caLoading}
        watchlist={watchlist}
        onToggleWatch={toggleWatchlist}
        isWatched={isWatched}
        dataUpdatedAt={dataUpdatedAt}
      />
    </ErrorBoundary>
  );
}
