'use client';

import { useState } from 'react';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { TokenScanner } from '@/components/scanner/TokenScanner';
import { useScanner } from '@/hooks/useScanner';
import { EmptyState } from '@/components/ui';
import { useWallet } from '@solana/wallet-adapter-react';
import dynamic from 'next/dynamic';
import type { TokenData } from '@/lib/types';

const WalletMultiButtonDynamic = dynamic(
  async () => (await import('@solana/wallet-adapter-react-ui')).WalletMultiButton,
  { ssr: false },
);

// TEMP: Local scanner toolbar — scanner controls will move to a dedicated
// toolbar component in phase 06 (SCANNER_REWORK).
function ScannerToolbar({
  scanMode,
  onScanModeChange,
  preset,
  onPresetChange,
}: {
  scanMode: string;
  onScanModeChange: (mode: 'latest' | 'boosted' | 'both') => void;
  preset: string;
  onPresetChange: (preset: string) => void;
}) {
  const presets = ['gem', 'safe', 'degen', 'narrative', 'custom'];
  return (
    <div className="flex items-center gap-2 px-4 py-2 border-b border-gh-border-subtle bg-gh-surface flex-wrap">
      <div className="flex items-center gap-1.5">
        <label className="text-gh-muted text-xs">Mode:</label>
        <select
          value={scanMode}
          onChange={(e) => onScanModeChange(e.target.value as 'latest' | 'boosted' | 'both')}
          className="bg-gh-card border border-gh-border text-gh-text text-xs px-2 py-1 rounded"
          aria-label="Scan mode"
        >
          <option value="latest">Latest</option>
          <option value="boosted">Boosted</option>
          <option value="both">Both</option>
        </select>
      </div>
      <div className="flex gap-1 flex-wrap">
        {presets.map((p) => (
          <button
            key={p}
            onClick={() => onPresetChange(p)}
            className={`text-xs px-2.5 py-1 rounded border transition-colors ${
              preset === p
                ? 'bg-gh-amber text-gh-bg border-gh-amber font-semibold'
                : 'bg-gh-raised text-gh-muted border-gh-border hover:text-gh-text'
            }`}
            aria-pressed={preset === p}
          >
            {p.charAt(0).toUpperCase() + p.slice(1)}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ScannerPage() {
  const {
    tokens,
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
  } = useScanner();

  const { connected } = useWallet();
  const [swapToken, setSwapToken] = useState<TokenData | null | undefined>(undefined);

  const handleSwapOpen = (token: TokenData | null) => {
    setSwapToken(token);
  };

  return (
    <ErrorBoundary>
      <ScannerToolbar
        scanMode={scanMode}
        onScanModeChange={setScanMode}
        preset={preset}
        onPresetChange={setPresetValue}
      />
      {!connected ? (
        <div className="flex items-center justify-center min-h-[60vh] px-4">
          <EmptyState
            title="Connect Wallet"
            description="Connect your Solana wallet to start scanning for gems"
            action={
              <WalletMultiButtonDynamic className="wallet-adapter-button wallet-adapter-button-trigger" />
            }
          />
        </div>
      ) : (
        <TokenScanner
          tokens={tokens}
          loading={loading}
          error={error}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filter={filter}
          onFilterChange={setFilter}
          onSwapOpen={handleSwapOpen}
          swapToken={swapToken}
          onSwapClose={() => setSwapToken(undefined)}
          stats={stats}
          onExport={exportCSV}
          onRefresh={scanToken}
          preset={preset}
          caLoading={caLoading}
        />
      )}
    </ErrorBoundary>
  );
}
