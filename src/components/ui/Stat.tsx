'use client';
/**
 * Stat — single metric card (DESIGN_SPEC §6).
 * Value uses the mono font with tabular numerals; delta shows sign + color + icon.
 */
import * as React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface StatProps {
  label: string;
  value: React.ReactNode;
  /** Numeric change — renders sign + icon + color (never color alone). */
  delta?: number;
  /** Suffix rendered after the value (e.g. "%"). */
  suffix?: string;
  /** Secondary line under the value. */
  hint?: React.ReactNode;
  className?: string;
}

export const Stat = React.forwardRef<HTMLDivElement, StatProps>(
  ({ label, value, delta, suffix, hint, className }, ref) => {
    const positive = delta !== undefined && delta > 0;
    const negative = delta !== undefined && delta < 0;
    const DeltaIcon = positive ? TrendingUp : negative ? TrendingDown : null;

    return (
      <div
        ref={ref}
        className={cn(
          'rounded-md border border-gh-border-subtle bg-gh-card px-4 py-3',
          className,
        )}
      >
        <div className="text-xs font-medium uppercase tracking-wider text-gh-muted">{label}</div>
        <div className="mt-1 flex items-baseline gap-1 font-mono text-xl font-bold tabular-nums text-gh-text">
          <span>{value}</span>
          {suffix && <span className="text-sm font-semibold text-gh-muted">{suffix}</span>}
        </div>
        {delta !== undefined && (
          <div
            className={cn(
              'mt-0.5 flex items-center gap-1 text-xs font-semibold',
              positive && 'text-positive',
              negative && 'text-negative',
              !positive && !negative && 'text-gh-muted',
            )}
          >
            {DeltaIcon && <DeltaIcon size={12} strokeWidth={2} aria-hidden />}
            <span>
              {positive ? '+' : negative ? '−' : ''}
              {Math.abs(delta).toFixed(2)}%
            </span>
          </div>
        )}
        {hint && <div className="mt-1 text-xs text-gh-muted">{hint}</div>}
      </div>
    );
  },
);
Stat.displayName = 'Stat';
