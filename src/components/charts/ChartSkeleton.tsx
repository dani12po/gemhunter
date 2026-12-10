'use client';

import * as React from 'react';
import { cn } from '@/lib/cn';

interface ChartSkeletonProps {
  height?: number | string;
  className?: string;
}

/**
 * Loading skeleton for chart areas.
 * Matches chart container dimensions to avoid layout shift.
 */
export function ChartSkeleton({ height = 300, className }: ChartSkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Loading chart…"
      className={cn('w-full animate-pulse rounded-md bg-gh-surface', className)}
      style={{ height }}
    >
      {/* Fake candles */}
      <div className="flex h-4/5 items-end gap-1 px-4 pb-2 pt-4">
        {Array.from({ length: 24 }).map((_, i) => (
          <div
            key={i}
            className="flex-1 rounded-sm bg-gh-raised"
            style={{ height: `${20 + Math.sin(i * 0.6) * 25 + Math.random() * 20}%` }}
          />
        ))}
      </div>
      {/* Fake x-axis */}
      <div className="flex justify-between px-4 py-1">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-2 w-10 rounded-sm bg-gh-raised" />
        ))}
      </div>
    </div>
  );
}
