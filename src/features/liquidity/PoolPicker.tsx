'use client';

/**
 * Detected LP positions list (Remove tab) — extracted from the monolith (T4).
 * Pool cards wrapped with HoverLift for P07 UX polish.
 */

import { Button, Skeleton } from '@/components/ui';
import { HoverLift } from '@/components/motion/HoverLift';
import { TRADE_CONTENT as C } from '@/content/trade';
import { formatAmount, shortAddr, copyToClipboard } from './utils/math';
import type { DetectedLpPool } from './types';

export interface PoolPickerProps {
  detectedPools: DetectedLpPool[];
  scanningPools: boolean;
  connected: boolean;
  selectedPoolId?: string;
  onSelect: (pool: DetectedLpPool) => void;
  onRefresh: () => void;
  onSwitchToAdd: () => void;
}

export function PoolPicker({
  detectedPools,
  scanningPools,
  connected,
  selectedPoolId,
  onSelect,
  onRefresh,
  onSwitchToAdd,
}: PoolPickerProps) {
  return (
    <div className="rounded-xl border border-gh-border bg-gh-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-[.06em] text-gh-muted">
          Detected LP Positions
        </span>
        <Button
          size="sm"
          variant="secondary"
          onClick={onRefresh}
          disabled={scanningPools || !connected}
          aria-label="Refresh LP positions"
        >
          {scanningPools ? '…' : 'Refresh'}
        </Button>
      </div>

      {scanningPools ? (
        <div className="flex flex-col gap-2">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="animate-pulse rounded-lg border border-gh-border bg-gh-bg p-3"
            >
              <div className="mb-2 flex justify-between">
                <Skeleton className="h-3.5 w-[120px]" />
                <Skeleton className="h-3.5 w-[60px]" />
              </div>
              <Skeleton className="h-2.5 w-[160px]" />
            </div>
          ))}
        </div>
      ) : detectedPools.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <div className="mb-1 text-sm text-gh-muted">No liquidity positions yet.</div>
          <div className="mb-4 text-[11px] text-gh-subtle">
            Add liquidity to get started.
          </div>
          <Button variant="primary" size="sm" onClick={onSwitchToAdd} aria-label="Add liquidity">
            {C.liquidityAddTab}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {detectedPools.map((lp) => (
            <HoverLift key={lp.poolId} glow="amber">
            <div
              onClick={() => onSelect(lp)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSelect(lp);
              }}
              className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                selectedPoolId === lp.poolId
                  ? 'border-accent bg-gh-card-hover'
                  : 'border-gh-border bg-gh-bg hover:border-gh-border-subtle'
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-bold text-gh-text">{lp.poolName}</span>
                  <span className="rounded border border-gh-border bg-gh-bg px-1.5 py-px text-[9px] text-gh-muted">
                    CPMM
                  </span>
                </div>
                <span className="text-xs font-bold text-positive">{lp.lpBalance} LP</span>
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    copyToClipboard(lp.poolId);
                  }}
                  className="border-none bg-transparent p-0 font-mono text-[10px] text-gh-subtle"
                  aria-label="Copy pool ID"
                >
                  {shortAddr(lp.poolId)}
                </button>
                <span className="text-[10px] text-gh-muted">Share: {lp.sharePercent}%</span>
              </div>
              {lp.lpSupply > 0n && (
                <div className="mt-1.5 flex gap-3 text-[10px] text-gh-subtle">
                  <span>
                    {lp.symbolA}:{' '}
                    {formatAmount((lp.lpBalanceRaw * lp.reserveA) / lp.lpSupply, lp.decimalsA)}
                  </span>
                  <span>
                    {lp.symbolB}:{' '}
                    {formatAmount((lp.lpBalanceRaw * lp.reserveB) / lp.lpSupply, lp.decimalsB)}
                  </span>
                </div>
              )}
            </div>
            </HoverLift>
          ))}
        </div>
      )}
    </div>
  );
}
