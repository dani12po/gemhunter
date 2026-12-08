'use client';

/**
 * Remove Liquidity form (T4): percent selector, amount display, output
 * preview with slippage-adjusted minimums.
 */

import { Input, Button } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import { formatAmount, calcRemoveOutput } from './utils/math';
import { applySlippage } from './utils/slippage';
import type { DetectedLpPool } from './types';

export interface RemoveLiquidityFormProps {
  selectedLpPool: DetectedLpPool;
  removePercent: number;
  setRemovePercent: (p: number) => void;
  feeEarned: { tokenA: string; tokenB: string } | null;
  onRemove: () => void;
  onSwitchToAdd: () => void;
}

export function RemoveLiquidityForm({
  selectedLpPool,
  removePercent,
  setRemovePercent,
  feeEarned,
  onRemove,
  onSwitchToAdd,
}: RemoveLiquidityFormProps) {
  const lpToBurn = (selectedLpPool.lpBalanceRaw * BigInt(Math.trunc(removePercent))) / 100n;
  const poolMath = {
    lpSupply: selectedLpPool.lpSupply,
    reserveA: selectedLpPool.reserveA,
    reserveB: selectedLpPool.reserveB,
  };
  const { outA, outB } = calcRemoveOutput(poolMath, lpToBurn);
  const minA = applySlippage(outA, 100); // 1% slippage, matches the SDK
  const minB = applySlippage(outB, 100);

  return (
    <div className="rounded-xl border border-gh-border bg-gh-card p-4">
      <span className="mb-2.5 block text-[11px] uppercase tracking-[.06em] text-gh-muted">
        Withdrawal Amount
      </span>
      <div className="flex flex-col gap-4">
        <div className="flex gap-2">
          {[25, 50, 75, 100].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setRemovePercent(p)}
              className={`flex-1 cursor-pointer rounded py-2 text-[11px] font-bold transition-colors ${
                removePercent === p
                  ? 'border-none bg-accent text-gh-bg'
                  : 'border border-accent bg-transparent text-accent'
              }`}
            >
              {p}%
            </button>
          ))}
        </div>

        <div className="relative">
          <Input
            value={formatAmount(lpToBurn, selectedLpPool.lpDecimals)}
            readOnly
            className="font-mono text-lg"
            aria-label="LP amount to withdraw"
          />
          <button
            type="button"
            onClick={() => setRemovePercent(100)}
            className="absolute right-3 top-1/2 -translate-y-1/2 border-none bg-transparent text-[11px] font-bold text-accent"
          >
            MAX
          </button>
        </div>

        <div className="rounded-lg border border-gh-border bg-gh-bg p-3">
          <div className="mb-1 flex justify-between">
            <span className="text-xs text-gh-muted">You will receive:</span>
          </div>
          <div className="flex justify-between text-sm">
            <span>{selectedLpPool.symbolA}</span>
            <span className="font-mono text-positive">
              +{formatAmount(outA, selectedLpPool.decimalsA)}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span>{selectedLpPool.symbolB}</span>
            <span className="font-mono text-positive">
              +{formatAmount(outB, selectedLpPool.decimalsB)}
            </span>
          </div>
          <div className="mt-2 flex justify-between border-t border-gh-border pt-2 text-[11px]">
            <span className="text-gh-muted">{C.liquidityMinReceive}</span>
            <span className="font-mono">
              {formatAmount(minA, selectedLpPool.decimalsA, 6)} /{' '}
              {formatAmount(minB, selectedLpPool.decimalsB, 6)}
            </span>
          </div>

          {feeEarned && (
            <div className="mt-3 border-t border-gh-border pt-3">
              <div className="mb-1.5 text-[11px] font-bold text-accent">
                Estimated Earned Fees
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gh-muted">{selectedLpPool.symbolA}:</span>
                <span className="text-accent">+{feeEarned.tokenA}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gh-muted">{selectedLpPool.symbolB}:</span>
                <span className="text-accent">+{feeEarned.tokenB}</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2.5">
          <Button
            onClick={onRemove}
            variant="destructive"
            className="flex-1"
            aria-label={C.liquidityRemoveButtonLabel}
          >
            {C.liquidityRemoveButtonLabel}
          </Button>
          <Button onClick={onSwitchToAdd} variant="secondary" className="flex-1">
            {C.liquiditySwitchToAdd}
          </Button>
        </div>
      </div>
    </div>
  );
}
