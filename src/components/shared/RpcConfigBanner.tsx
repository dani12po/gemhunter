'use client';

import React from 'react';
import { Banner } from '@/components/ui';

/**
 * Shows a non-blocking banner when the app is configured for mainnet-beta
 * but NEXT_PUBLIC_SOLANA_RPC_URL is not set. Reads raw inlined env on purpose —
 * the validated clientEnv layer throws on this misconfiguration, so this
 * component must not import it.
 */
export function RpcConfigBanner() {
  const isMainnet = process.env.NEXT_PUBLIC_SOLANA_NETWORK === 'mainnet-beta';
  const hasRpc = Boolean(process.env.NEXT_PUBLIC_SOLANA_RPC_URL);
  const show = isMainnet && !hasRpc;
  if (!show) return null;

  return (
    <Banner variant="warning" className="mb-3">
      <p className="text-sm">
        RPC not configured — mainnet-beta is selected but NEXT_PUBLIC_SOLANA_RPC_URL is empty. Set
        a provider endpoint (Helius/Alchemy/QuickNode) in .env.local.
      </p>
    </Banner>
  );
}

export default RpcConfigBanner;
