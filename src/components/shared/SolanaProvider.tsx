'use client';

import React, { useMemo } from 'react';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletAdapterNetwork } from '@solana/wallet-adapter-base';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom';
import { SolflareWalletAdapter } from '@solana/wallet-adapter-solflare';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { IS_MAINNET, getRpcEndpoint } from '../../lib/network/defaults';
import { toast } from 'sonner';

// Network default is DEVNET (SEC-07): mainnet requires explicit, validated opt-in
// via NEXT_PUBLIC_SOLANA_NETWORK (see src/lib/network/defaults.ts).
// No fallback to third-party public endpoints — configure NEXT_PUBLIC_SOLANA_RPC_URL.
const network = IS_MAINNET ? WalletAdapterNetwork.Mainnet : WalletAdapterNetwork.Devnet;
const endpoint = getRpcEndpoint();

export const SolanaProvider = ({ children }: { children: React.ReactNode }) => {
  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter({ network })],
    [],
  );

  function handleWalletError(error: Error) {
    // Connection errors shown as toast, not crash
    if (
      error.name !== 'WalletNotReadyError' &&
      error.name !== 'WalletNotSelectedError'
    ) {
      toast.error(`Wallet error: ${error.message}`, { duration: 4000 });
    }
  }

  return (
    <ConnectionProvider endpoint={endpoint} config={{ commitment: 'confirmed' }}>
      <WalletProvider wallets={wallets} autoConnect onError={handleWalletError}>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
};
