'use client';

/**
 * SwapConfirm — additional confirmation dialog shown before executing a swap
 * with dangerous price impact (> 5%) or a HIGH-risk token (non-blocking banner).
 */

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  Banner,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import type { SwapToken } from '@/lib/swap/tokens';
import { priceImpactPct, type SwapQuote } from '@/lib/swap/quote';
import { SwapReview } from './SwapReview';

interface SwapConfirmProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  quote: SwapQuote;
  fromToken: SwapToken;
  toToken: SwapToken;
  amount: string;
  countdown: number;
  highRisk: boolean;
}

export const SwapConfirm: React.FC<SwapConfirmProps> = ({
  open,
  onOpenChange,
  onConfirm,
  quote,
  fromToken,
  toToken,
  amount,
  countdown,
  highRisk,
}) => {
  const impact = priceImpactPct(quote);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{C.swapConfirmTitle}</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3 text-sm">
          {impact > 5 && (
            <Banner variant="error">
              <span className="flex items-center gap-2">
                <AlertTriangle size={14} aria-hidden="true" />
                {C.swapPriceImpactHighWarning}
              </span>
            </Banner>
          )}
          {highRisk && (
            <Banner variant="warning">{C.swapHighRiskTokenWarning(toToken.symbol)}</Banner>
          )}
          <SwapReview
            quote={quote}
            fromToken={fromToken}
            toToken={toToken}
            amount={amount}
            countdown={countdown}
          />
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {C.cancelButton}
          </Button>
          <Button variant="primary" onClick={onConfirm}>
            {C.confirmButton}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
