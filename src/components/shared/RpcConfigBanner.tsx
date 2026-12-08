'use client';

import React from 'react';

/**
 * Shows a non-blocking banner when the app is configured for mainnet-beta
 * but NEXT_PUBLIC_SOLANA_RPC_URL is not set. Reads raw inlined env on purpose —
 * the validated clientEnv layer throws on this misconfiguration, so this
 * component must not import it.
 * (Simple UI for now — polished in phase 04.)
 */
export function RpcConfigBanner() {
  const isMainnet = process.env.NEXT_PUBLIC_SOLANA_NETWORK === 'mainnet-beta';
  const hasRpc = Boolean(process.env.NEXT_PUBLIC_SOLANA_RPC_URL);
  const show = isMainnet && !hasRpc;
  if (!show) return null;

  return (
    <div
      role="alert"
      style={{
        background: '#3a2a10',
        borderBottom: '1px solid #f5a623',
        color: '#f5c97a',
        padding: '8px 16px',
        fontSize: 12,
        fontFamily: 'monospace',
      }}
    >
      ⚠ RPC not configured — mainnet-beta is selected but NEXT_PUBLIC_SOLANA_RPC_URL is empty. Set a
      provider endpoint (Helius/Alchemy/QuickNode) in .env.local.
    </div>
  );
}

export default RpcConfigBanner;
