'use client';

/**
 * Sidebar card: the user's LP position for the current pair (T4).
 */

import { Button } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import type { TokenMeta, UserPoolPosition } from './types';

export interface PositionsListProps {
  userPosition: UserPoolPosition | null;
  tokenA: TokenMeta | null;
  tokenB: TokenMeta | null;
  feeEarned: { tokenA: string; tokenB: string } | null;
  tradeFeeRate?: number;
  onRemove: () => void;
}

export function PositionsList({
  userPosition,
  tokenA,
  tokenB,
  feeEarned,
  tradeFeeRate,
  onRemove,
}: PositionsListProps) {
  return (
    <div
      className={`rounded-xl border bg-gh-card p-4 text-[11px] ${
        userPosition ? 'border-info/30' : 'border-gh-border'
      }`}
    >
      <div className={`mb-3 font-bold ${userPosition ? 'text-info' : 'text-gh-muted'}`}>
        Your Liquidity Position
      </div>
      {!userPosition ? (
        <div className="text-[10px] text-gh-subtle">
          Enter Token B to see your position
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex justify-between">
            <span>LP Balance:</span>
            <span className="text-info">{userPosition.lpBalance}</span>
          </div>
          <div className="flex justify-between">
            <span>Share:</span>
            <span className="text-info">{userPosition.sharePercent}%</span>
          </div>
          <div className="my-1 h-px bg-gh-border" />
          <div className="flex justify-between">
            <span>Value {tokenA?.symbol}:</span>
            <span>{userPosition.valueA}</span>
          </div>
          <div className="flex justify-between">
            <span>Value {tokenB?.symbol}:</span>
            <span>{userPosition.valueB}</span>
          </div>

          {feeEarned && (
            <>
              <div className="my-1 h-px bg-gh-border" />
              <div className="mb-1 text-[10px] font-bold text-accent">
                Estimated Fees Earned
              </div>
              <div className="flex justify-between">
                <span>Fee {tokenA?.symbol}:</span>
                <span className="text-positive">+{feeEarned.tokenA}</span>
              </div>
              <div className="flex justify-between">
                <span>Fee {tokenB?.symbol}:</span>
                <span className="text-positive">+{feeEarned.tokenB}</span>
              </div>
              <div className="mt-1 text-[9px] text-gh-subtle">
                * Estimate based on the pool fee rate ({(tradeFeeRate ?? 0) / 10000}%)
              </div>
            </>
          )}

          <Button
            variant="destructive"
            size="sm"
            className="mt-2 w-full"
            onClick={onRemove}
            aria-label="Remove liquidity"
          >
            {C.liquidityRemoveTab}
          </Button>
        </div>
      )}
    </div>
  );
}
