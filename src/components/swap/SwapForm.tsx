'use client';

/**
 * SwapForm — FROM/TO token panels, flip, amount input, token selector triggers.
 * Presentational only; state lives in SwapUI.
 */

import React from 'react';
import { ArrowUpDown, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import type { SwapToken } from '@/lib/swap/tokens';

interface SwapFormProps {
  fromToken: SwapToken;
  toToken: SwapToken;
  amount: string;
  fromBalance: string;
  toBalance: string;
  /** Estimated output (display string) or null while loading / no quote */
  output: string | null;
  loadingQuote: boolean;
  onAmountChange: (v: string) => void;
  onFlip: () => void;
  onSelectFrom: () => void;
  onSelectTo: () => void;
  onMax: () => void;
}

function TokenButton({
  token,
  onClick,
  label,
}: {
  token: SwapToken;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex shrink-0 items-center gap-2 rounded-full border border-gh-border bg-raised px-3 py-1.5 text-gh-text hover:border-gh-muted hover:bg-gh-card-hover transition-colors"
    >
      {token.logoURI ? (
        // Remote logo: plain <img> keeps next/image out of the runtime path
        // eslint-disable-next-line @next/next/no-img-element
        <img src={token.logoURI} alt="" className="h-5 w-5 rounded-full" loading="lazy" />
      ) : (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-raised text-[10px] font-semibold text-gh-muted">
          {token.symbol.slice(0, 2)}
        </span>
      )}
      <span className="text-sm font-semibold">{token.symbol}</span>
      <ChevronDown size={14} aria-hidden="true" className="text-gh-muted" />
    </button>
  );
}

export const SwapForm: React.FC<SwapFormProps> = ({
  fromToken,
  toToken,
  amount,
  fromBalance,
  toBalance,
  output,
  loadingQuote,
  onAmountChange,
  onFlip,
  onSelectFrom,
  onSelectTo,
  onMax,
}) => (
  <div className="space-y-1">
    <div className="rounded-lg border border-gh-border-subtle bg-gh-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs text-gh-muted">{C.swapInputLabel}</span>
        <span className="flex items-center gap-2 text-xs text-gh-muted">
          <span aria-hidden="true">{`Balance: ${fromBalance}`}</span>
          <button
            type="button"
            onClick={onMax}
            className="font-semibold text-accent hover:underline disabled:pointer-events-none disabled:opacity-40"
            disabled={fromBalance === '—' || fromBalance === '0'}
          >
            {C.swapMaxLabel}
          </button>
        </span>
      </div>
      <div className="flex items-center gap-2">
        <TokenButton token={fromToken} onClick={onSelectFrom} label={C.swapSelectToken} />
        <input
          type="text"
          inputMode="decimal"
          value={amount}
          onChange={(e) => onAmountChange(e.target.value)}
          placeholder={C.swapInputPlaceholder}
          aria-label={`${C.swapInputLabel} (${fromToken.symbol})`}
          className="w-full flex-1 bg-transparent text-right font-mono text-xl text-gh-text placeholder:text-gh-subtle outline-none"
        />
      </div>
    </div>

    <div className="relative z-10 flex justify-center">
      <Button
        variant="secondary"
        size="icon-sm"
        onClick={onFlip}
        aria-label={C.swapReverseTokens}
        className="rounded-full border-2"
      >
        <ArrowUpDown size={14} aria-hidden="true" />
      </Button>
    </div>

    <div className="rounded-lg border border-gh-border-subtle bg-gh-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs text-gh-muted">{C.swapOutputLabel}</span>
        <span className="text-xs text-gh-muted">{`Balance: ${toBalance}`}</span>
      </div>
      <div className="flex items-center gap-2">
        <TokenButton token={toToken} onClick={onSelectTo} label={C.swapSelectToken} />
        <div className="w-full flex-1 text-right">
          {loadingQuote ? (
            <span className="text-sm text-gh-muted">{C.swapQuoteLoadingText}</span>
          ) : output !== null ? (
            <span className="font-mono text-xl text-gh-text">{output}</span>
          ) : (
            <span className="font-mono text-xl text-gh-subtle">—</span>
          )}
        </div>
      </div>
    </div>
  </div>
);
