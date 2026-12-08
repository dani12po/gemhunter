'use client';

/**
 * Sidebar card: DEX info + pool statistics (reserves, fee rate, share) (T4).
 */

import { formatAmount, poolRatio } from './utils/math';
import type { PoolInfo, TokenMeta, UserPoolPosition } from './types';

export interface PoolStatsProps {
  pool: PoolInfo | null;
  poolChecking: boolean;
  tokenA: TokenMeta | null;
  tokenB: TokenMeta | null;
  userPosition: UserPoolPosition | null;
}

export function PoolStats({ pool, poolChecking, tokenA, tokenB, userPosition }: PoolStatsProps) {
  const exists = pool?.exists;
  const ratio =
    exists && tokenA && tokenB ? poolRatio(pool, tokenA.decimals, tokenB.decimals) : null;

  return (
    <div className="rounded-xl border border-gh-border bg-gh-card p-4 text-[11px]">
      <div className="mb-2 font-bold text-gh-text">Pool Stats</div>
      {!exists ? (
        <div className="text-gh-muted leading-relaxed">
          {poolChecking
            ? 'Checking pool…'
            : 'No pool detected for this pair — a new pool will be created when you add liquidity.'}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {ratio && (
            <div className="flex justify-between">
              <span className="text-gh-muted">
                1 {tokenA?.symbol} =
              </span>
              <span className="font-mono">
                {ratio} {tokenB?.symbol}
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-gh-muted">Reserve {tokenA?.symbol}:</span>
            <span className="font-mono">
              {formatAmount(pool.reserveA, tokenA?.decimals ?? 9)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gh-muted">Reserve {tokenB?.symbol}:</span>
            <span className="font-mono">
              {formatAmount(pool.reserveB, tokenB?.decimals ?? 9)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gh-muted">Fee rate:</span>
            <span className="font-mono">{(pool.tradeFeeRate / 10000).toFixed(2)}%</span>
          </div>
          {userPosition && (
            <div className="flex justify-between">
              <span className="text-gh-muted">Your share:</span>
              <span className="font-mono text-info">{userPosition.sharePercent}%</span>
            </div>
          )}
        </div>
      )}
      <div className="mt-3 border-t border-gh-border-subtle pt-2 leading-relaxed text-gh-muted">
        <strong className="text-gh-text">Raydium:</strong> standard AMM, low fees. Suited for new
        tokens and broad liquidity.
      </div>
    </div>
  );
}
