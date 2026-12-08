'use client';

/**
 * SwapSettings — slippage tolerance presets (0.1/0.5/1/2/5%) + custom input.
 * Validation lives in src/lib/swap/slippage.ts (pure, tested).
 */

import React, { useState } from 'react';
import { Banner, Input } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import {
  SLIPPAGE_PRESETS,
  SLIPPAGE_MIN_PCT,
  SLIPPAGE_MAX_PCT,
  bpsToPctLabel,
  validateSlippage,
} from '@/lib/swap/slippage';

interface SwapSettingsProps {
  /** Currently active slippage in basis points (e.g. 50 = 0.5%) */
  slippageBps: number;
  onSlippageChange: (bps: number) => void;
}

export const SwapSettings: React.FC<SwapSettingsProps> = ({
  slippageBps,
  onSlippageChange,
}) => {
  const [custom, setCustom] = useState('');
  const [showCustom, setShowCustom] = useState(false);
  const [validation, setValidation] = useState(() => validateSlippage(slippageBps / 100));
  const selectPreset = (pct: number) => {
    const v = validateSlippage(pct);
    setValidation(v);
    if (v.valid) {
      setShowCustom(false);
      setCustom('');
      onSlippageChange(v.bps);
    }
  };

  const applyCustom = (value: string) => {
    setCustom(value);
    const v = validateSlippage(value);
    setValidation(v);
    if (v.valid) {
      onSlippageChange(v.bps);
    }
  };


  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-xs text-gh-muted">{C.swapSlippageLabel}</span>
        {SLIPPAGE_PRESETS.map((pct) => {
          const active = !showCustom && Math.round(pct * 100) === slippageBps;
          return (
            <button
              key={pct}
              type="button"
              onClick={() => selectPreset(pct)}
              aria-pressed={active}
              className={
                active
                  ? 'rounded-sm border border-accent/50 bg-accent/12 px-2 py-0.5 text-xs text-accent'
                  : 'rounded-sm border border-gh-border px-2 py-0.5 text-xs text-gh-muted hover:text-gh-text hover:border-gh-muted transition-colors'
              }
            >
              {pct}%
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setShowCustom((p) => !p)}
          aria-pressed={showCustom}
          className={
            showCustom
              ? 'rounded-sm border border-accent/50 bg-accent/12 px-2 py-0.5 text-xs text-accent'
              : 'rounded-sm border border-gh-border px-2 py-0.5 text-xs text-gh-muted hover:text-gh-text hover:border-gh-muted transition-colors'
          }
        >
          {showCustom && validation.valid ? bpsToPctLabel(slippageBps) : 'Custom'}
        </button>
        {showCustom && (
          <Input
            type="number"
            inputMode="decimal"
            step="0.05"
            min={SLIPPAGE_MIN_PCT}
            max={SLIPPAGE_MAX_PCT}
            value={custom}
            onChange={(e) => applyCustom(e.target.value)}
            placeholder="0.50"
            aria-label={`${C.swapSlippageLabel} (${C.swapSlippageUnit})`}
            className="w-20 text-xs"
            invalid={custom !== '' && !validation.valid}
          />
        )}
        {!showCustom && (
          <span className="ml-auto text-xs font-mono text-gh-text">
            {bpsToPctLabel(slippageBps)}
          </span>
        )}
      </div>
      {showCustom && custom !== '' && !validation.valid && (
        <p className="text-xs text-negative" role="alert">
          {C.swapSlippageRangeError}
        </p>
      )}
      {validation.valid && validation.warning && (
        <Banner variant="warning">{C.swapSlippageHighWarning}</Banner>
      )}
    </div>
  );
};
