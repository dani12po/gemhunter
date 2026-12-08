'use client';

/**
 * T6 — network consistency for all trading pages.
 *
 * `useNetworkGuard` compares the wallet's actual network (genesis hash) with
 * the app's configured network. On mismatch, transaction buttons must be
 * disabled and a Banner shown. On mainnet, an extra real-funds warning is
 * rendered.
 */

import { Banner } from '@/components/ui';
import { useWalletNetwork } from '@/hooks/useWalletNetwork';
import { DEFAULT_NETWORK, IS_MAINNET } from '@/lib/network/defaults';
import { TRADE_CONTENT as C } from '@/content/trade';

const APP_NETWORK_LABEL: Record<string, string> = {
  'mainnet-beta': 'Mainnet',
  devnet: 'Devnet',
  testnet: 'Testnet',
};

export function useNetworkGuard(): {
  /** True when the wallet network differs from the app network */
  mismatch: boolean;
  /** True while the wallet network is still being detected */
  pending: boolean;
  /** Disable transaction buttons while mismatched */
  txDisabled: boolean;
  walletLabel: string;
  appLabel: string;
} {
  const { network } = useWalletNetwork();
  const pending = network === 'unknown';
  const mismatch = !pending && network !== DEFAULT_NETWORK;
  return {
    mismatch,
    pending,
    txDisabled: mismatch,
    walletLabel: APP_NETWORK_LABEL[network] ?? network,
    appLabel: APP_NETWORK_LABEL[DEFAULT_NETWORK] ?? DEFAULT_NETWORK,
  };
}

export function TradingNetworkBanners() {
  const { mismatch, walletLabel, appLabel } = useNetworkGuard();
  return (
    <>
      {mismatch && (
        <Banner variant="warning" className="mb-3">
          {C.networkMismatchBanner(walletLabel, appLabel)}
          <p className="mt-1 text-xs text-gh-muted">{C.txDisabledByNetwork}</p>
        </Banner>
      )}
      {IS_MAINNET && (
        <Banner variant="warning" className="mb-3">
          {C.mainnetBanner}
        </Banner>
      )}
    </>
  );
}
