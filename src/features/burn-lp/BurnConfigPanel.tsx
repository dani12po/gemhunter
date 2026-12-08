'use client';

/**
 * Burn configuration panel (T5): selected position, percentage slider,
 * amount display, result, destructive button.
 */

import { Button, Label, TxLink } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import { DEFAULT_NETWORK } from '@/lib/network/defaults';
import type { BurnResult, LiquidityPosition } from './types';

export interface BurnConfigPanelProps {
  selectedPosition: LiquidityPosition | null;
  burnPercentage: number;
  setBurnPercentage: (p: number) => void;
  burnAmountDisplay: string;
  burnResult: BurnResult | null;
  burnRaw: bigint;
  isLoading: boolean;
  statusMsg: string;
  connected: boolean;
  txDisabled: boolean;
  onOpenConfirm: () => void;
}

const PERCENT_PRESETS = [0, 25, 50, 75, 100] as const;

export function BurnConfigPanel(props: BurnConfigPanelProps) {
  const {
    selectedPosition,
    burnPercentage,
    setBurnPercentage,
    burnAmountDisplay,
    burnResult,
    burnRaw,
    isLoading,
    statusMsg,
    connected,
    txDisabled,
    onOpenConfirm,
  } = props;

  if (!selectedPosition) {
    return (
      <div className="rounded-xl border border-gh-border-subtle bg-gh-card p-5">
        <h2 className="mt-0 mb-4 text-sm font-bold text-negative">Burn Configuration</h2>
        <div className="py-10 text-center text-xs text-gh-subtle">{C.burnLpSelectPosition}</div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gh-border-subtle bg-gh-card p-5">
      <h2 className="mt-0 mb-4 text-sm font-bold text-negative">Burn Configuration</h2>

      <div className="mb-5 rounded-lg bg-gh-bg p-3.5">
        <div className="mb-1.5 text-[11px] text-gh-muted">SELECTED POSITION</div>
        <div className="mb-1 text-sm font-bold text-accent">{selectedPosition.dex}</div>
        <div className="text-xs text-gh-muted">LP Tokens: {selectedPosition.lpBalance}</div>
        <div className="mt-1.5 font-mono text-[10px] text-gh-subtle">
          {selectedPosition.lpTokenMint.slice(0, 22)}…
        </div>
      </div>

      <div className="mb-5">
        <Label className="mb-2 block text-[11px] text-gh-muted">
          {C.burnLpPercentLabel}: <strong className="text-negative">{burnPercentage}%</strong>
        </Label>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={burnPercentage}
          onChange={(e) => setBurnPercentage(parseInt(e.target.value))}
          className="h-1.5 w-full rounded bg-gh-border accent-red-500"
          aria-label={C.burnLpPercentLabel}
        />
        <div className="mt-2 flex justify-between gap-1">
          {PERCENT_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setBurnPercentage(p)}
              className={`flex-1 cursor-pointer rounded py-1 text-[11px] transition-colors ${
                burnPercentage === p
                  ? 'border-none bg-negative text-white'
                  : 'border border-gh-border bg-gh-bg text-gh-muted hover:border-gh-border-subtle'
              }`}
            >
              {p}%
            </button>
          ))}
        </div>
      </div>

      <div className="mb-5 rounded-lg border border-negative/20 bg-gh-bg p-3.5">
        <div className="mb-1.5 text-[11px] text-gh-muted">{C.burnLpAmountLabel}</div>
        <div className="font-mono text-2xl font-bold text-negative">{burnAmountDisplay} LP</div>
        <div className="mt-1 text-[11px] text-gh-subtle">
          {burnPercentage === 100
            ? C.burnLpFullPosition
            : `(${burnPercentage}% of position)`}
        </div>
      </div>

      {burnResult && (
        <div
          className={`mb-3.5 rounded border p-3 ${
            burnResult.success
              ? 'border-positive/30 bg-positive/5'
              : 'border-negative/30 bg-negative/5'
          }`}
        >
          <div className={`text-xs ${burnResult.success ? 'text-positive' : 'text-negative'}`}>
            {burnResult.message}
          </div>
          {burnResult.txSignature && (
            <TxLink
              signature={burnResult.txSignature}
              network={DEFAULT_NETWORK}
              className="mt-2"
            >
              View on Explorer
            </TxLink>
          )}
        </div>
      )}

      <Button
        onClick={onOpenConfirm}
        disabled={isLoading || burnRaw <= 0n || !connected || txDisabled}
        variant="destructive"
        className="w-full"
        aria-label={C.burnLpBurnButton}
      >
        {isLoading ? statusMsg || C.processingText : C.burnLpBurnButton}
      </Button>

      {txDisabled && (
        <p className="mt-2 text-center text-[11px] text-negative">{C.txDisabledByNetwork}</p>
      )}
    </div>
  );
}
