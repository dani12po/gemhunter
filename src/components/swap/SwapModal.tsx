'use client';

/**
 * SwapModal — Quick Swap dialog (topbar / scanner).
 * Wraps the same SwapUI as the /app/swap page (single source, GH-F13).
 */

import React from 'react';
import { X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import { shortAddress } from '@/lib/format';
import type { TokenData } from '@/lib/types';
import SwapUI from './SwapUI';

interface SwapModalProps {
  token: TokenData | null;
  onClose: () => void;
}

export const SwapModal: React.FC<SwapModalProps> = ({ token, onClose }) => (
  <Dialog open onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="max-w-lg gap-0 overflow-y-auto p-0 max-h-[92vh]">
      <DialogHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {token?.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={token.imageUrl} alt="" className="h-6 w-6 rounded-full object-cover" />
            )}
            <div className="min-w-0">
              <DialogTitle className="truncate">
                {token ? `Swap → ${token.simbol}` : 'Quick Swap'}
              </DialogTitle>
              {token && (
                <p className="truncate font-mono text-xs text-gh-muted">
                  {shortAddress(token.address, 6, 6)}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={C.closeButton}
            className="rounded-sm p-1.5 text-gh-muted hover:bg-gh-card-hover hover:text-gh-text"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </DialogHeader>
      <div className="p-3">
        <SwapUI initialToToken={token ?? undefined} />
      </div>
      <div className="border-t border-gh-border-subtle px-4 py-2 text-center font-mono text-[10px] tracking-widest text-gh-subtle">
        POWERED BY JUPITER AGGREGATOR
      </div>
    </DialogContent>
  </Dialog>
);
