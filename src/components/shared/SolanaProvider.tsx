'use client';

import React, { useMemo } from 'react';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletAdapterNetwork } from '@solana/wallet-adapter-base';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom';
import { SolflareWalletAdapter } from '@solana/wallet-adapter-solflare';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { IS_MAINNET, getRpcEndpoint } from '../../lib/network/defaults';

require('@solana/wallet-adapter-react-ui/styles.css');

// ─── RPC Endpoints ───────────────────────────────────────────
// Priority: env variable > free providers that support CORS
// api.mainnet-beta.solana.com blocks browser requests (403)
// Use providers that explicitly allow browser/CORS requests

const MAINNET_RPC = process.env.NEXT_PUBLIC_RPC_URL
  || 'https://solana-mainnet.rpc.extrnode.com'   // extrnode — free, CORS ok
  ;

const DEVNET_RPC = getRpcEndpoint('devnet');

// Network default is DEVNET (SEC-07): mainnet requires explicit,
// validated opt-in via NEXT_PUBLIC_NETWORK (see src/lib/network/defaults.ts).
const network = IS_MAINNET ? WalletAdapterNetwork.Mainnet : WalletAdapterNetwork.Devnet;

export const SolanaProvider = ({ children }: { children: React.ReactNode }) => {
  const endpoint = useMemo(() => {
    if (network === WalletAdapterNetwork.Mainnet) return MAINNET_RPC;
    return DEVNET_RPC;
  }, []);

  const wallets = useMemo(() => [
    new PhantomWalletAdapter(),
    new SolflareWalletAdapter({ network }),
  ], [network]);

  return (
    <ConnectionProvider endpoint={endpoint} config={{ commitment: 'confirmed' }}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          {children}
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
};
