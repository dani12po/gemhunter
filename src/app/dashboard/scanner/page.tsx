'use client';

import { useState } from 'react';
import { Header } from '../../../components/layout/Header';
import { ErrorBoundary } from '../../../components/shared/ErrorBoundary';
import { TokenScanner } from '../../../components/scanner/TokenScanner';
import { useScanner } from '../../../hooks/useScanner';
import { EmptyState } from '../../../components/ui';
import { useWallet } from '@solana/wallet-adapter-react';
import dynamic from 'next/dynamic';
import type { TokenData } from '../../../lib/types';

const WalletMultiButtonDynamic = dynamic(
  async () => (await import('@solana/wallet-adapter-react-ui')).WalletMultiButton,
  { ssr: false },
);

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
      <Header
        scanMode={scanMode}
        onScanModeChange={setScanMode}
        preset={preset}
        onPresetChange={setPresetValue}
        onSwapOpen={() => handleSwapOpen(null)}
      />
      {!connected ? (
        <div
          style={{
            paddingTop: 96,
            paddingBottom: 60,
            maxWidth: 1280,
            margin: '0 auto',
            padding: '96px 16px 60px',
          }}
        >
          <EmptyState
            icon="◎"
            title="Connect Wallet"
            description="Connect your Solana wallet to start scanning for gems"
            action={<WalletMultiButtonDynamic className="wallet-adapter-button wallet-adapter-button-trigger" />}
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
