'use client';

/**
 * SwapStatus — transaction progress / success / failure display.
 * Success links to the explorer via TxLink with the correct cluster.
 * Success state shows amber CSS confetti particles.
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

/** Generate N amber confetti particles with random transforms. */
function ConfettiParticles({ count = 12 }: { count?: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: count }).map((_, i) => {
        const tx = `${(Math.random() - 0.5) * 60}px`;
        const rot = `${Math.random() * 360}deg`;
        const delay = `${i * 0.06}s`;
        const hue = Math.random() > 0.5 ? 'var(--gh-amber)' : 'var(--gh-fg)'; // allow-hex: confetti uses CSS vars not hex
        return (
          <span
            key={i}
            className="confetti-particle"
            style={{
              left: `${10 + Math.random() * 80}%`,
              top: `${10 + Math.random() * 60}%`,
              background: hue,
              '--tx': tx,
              '--rot': rot,
              animationDelay: delay,
            } as React.CSSProperties}
          />
        );
      })}
    </div>
  );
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
        className="relative flex flex-wrap items-center gap-2 overflow-hidden rounded-lg border border-positive/30 bg-positive/12 px-3 py-2 text-sm"
        role="status"
      >
        <ConfettiParticles count={14} />
        <span className="relative font-medium text-positive">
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
