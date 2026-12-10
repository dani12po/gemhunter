'use client';

import * as React from 'react';
import { cn } from '@/lib/cn';

interface ImpactEstimate {
  amount: number;
  priceImpactPct: string;
}

interface PriceImpactCurveProps {
  estimates?: ImpactEstimate[] | null;
  unavailable?: boolean;
  className?: string;
}

function fmtUsd(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n}`;
}

/**
 * Shows estimated price impact for $1k / $10k / $50k trades.
 * Hidden with explanation if reserves are unavailable (D6).
 * Colors use token variables only.
 */
export function PriceImpactCurve({ estimates, unavailable, className }: PriceImpactCurveProps) {
  if (unavailable || !estimates || estimates.length === 0) {
    return (
      <div
        className={cn(
          'rounded-md border border-gh-border-subtle bg-gh-surface p-3 text-xs text-gh-muted',
          className,
        )}
      >
        <span className="font-medium text-gh-text">Price Impact Estimate</span>
        <p className="mt-1">
          Pool reserve data is not available via the public DexScreener API (see{' '}
          <span className="font-mono">KNOWN_LIMITATIONS #6</span>). Price impact cannot
          be estimated without reserve amounts.
        </p>
      </div>
    );
  }

  return (
    <div className={cn('space-y-2', className)}>
      <div className="text-xs font-medium text-gh-text">Price Impact Estimate</div>
      <div className="text-[10px] text-gh-muted">
        Constant-product AMM approximation · actual impact may differ
      </div>
      <div className="space-y-1">
        {estimates.map(({ amount, priceImpactPct }) => {
          const pct = parseFloat(priceImpactPct);
          const color =
            pct >= 10
              ? 'var(--gh-red)'
              : pct >= 3
              ? 'var(--gh-amber)'
              : 'var(--gh-green)';
          const barWidth = Math.min(pct * 2, 100);

          return (
            <div key={amount} className="flex items-center gap-3">
              <span className="w-12 text-right text-xs font-mono text-gh-muted">
                {fmtUsd(amount)}
              </span>
              <div className="flex flex-1 items-center gap-2">
                <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-gh-raised">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full transition-all duration-500"
                    style={{ width: `${barWidth}%`, backgroundColor: color }}
                  />
                </div>
                <span className="w-14 text-right text-xs font-mono" style={{ color }}>
                  {pct.toFixed(2)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
