'use client';

import * as React from 'react';
import { cn } from '@/lib/cn';

interface BuySellBarProps {
  buys: number;
  sells: number;
  className?: string;
}

/**
 * Horizontal bar showing buy vs sell transaction ratio.
 * Colors use CSS token variables: --gh-green and --gh-red.
 */
export function BuySellBar({ buys, sells, className }: BuySellBarProps) {
  const total = buys + sells;
  if (total === 0) {
    return <span className="text-xs text-gh-muted">No trade data</span>;
  }

  const buyPct = (buys / total) * 100;
  const sellPct = 100 - buyPct;

  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex justify-between text-xs text-gh-muted">
        <span className="text-positive">
          Buys {buys.toLocaleString()} ({buyPct.toFixed(0)}%)
        </span>
        <span className="text-negative">
          Sells {sells.toLocaleString()} ({sellPct.toFixed(0)}%)
        </span>
      </div>
      <div
        className="flex h-2 w-full overflow-hidden rounded-full bg-gh-raised"
        role="meter"
        aria-label={`Buy/sell ratio: ${buyPct.toFixed(0)}% buys`}
        aria-valuenow={buyPct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full transition-all duration-500"
          style={{ width: `${buyPct}%`, backgroundColor: 'var(--gh-green)' }}
        />
        <div
          className="h-full transition-all duration-500"
          style={{ width: `${sellPct}%`, backgroundColor: 'var(--gh-red)' }}
        />
      </div>
    </div>
  );
}
