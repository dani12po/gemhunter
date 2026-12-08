'use client';

/**
 * SwapStatus — transaction progress / success / failure display.
 * Success links to the explorer via TxLink with the correct cluster.
 */

import React from 'react';
import { Loader2 } from 'lucide-react';
import { ErrorState, TxLink } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import { DEFAULT_NETWORK } from '@/lib/network/defaults';

export type SwapTxStatus = 'idle' | 'pending' | 'success' | 'error';

interface SwapStatusProps {
  status: SwapTxStatus;
  signature?: string;
  error?: string | null;
  amountLabel?: string;
}

export const SwapStatus: React.FC<SwapStatusProps> = ({
  status,
  signature,
  error,
  amountLabel,
}) => {
  if (status === 'idle') return null;

  if (status === 'pending') {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-gh-border-subtle bg-gh-surface px-3 py-2 text-sm text-gh-muted">
        <Loader2 size={14} aria-hidden="true" className="animate-spin" />
        {C.processingText}
      </div>
    );
  }

  if (status === 'success' && signature) {
    return (
      <div
        className="flex flex-wrap items-center gap-2 rounded-lg border border-positive/30 bg-positive/12 px-3 py-2 text-sm"
        role="status"
      >
        <span className="font-medium text-positive">
          {amountLabel ? `${C.successText} ${amountLabel}` : C.successText}
        </span>
        <TxLink signature={signature} network={DEFAULT_NETWORK} />
      </div>
    );
  }

  return (
    <ErrorState message={error || C.errorFallback} />
  );
};
