'use client';

import * as React from 'react';
import { cn } from '@/lib/cn';

interface StaleDataBadgeProps {
  timestamp: Date | number | null;
  isUpdating?: boolean;
  className?: string;
}

function formatTimeAgo(ts: Date | number): string {
  const now = Date.now();
  const time = typeof ts === 'number' ? ts : ts.getTime();
  const diffSec = Math.floor((now - time) / 1000);
  if (diffSec < 60) return `Updated ${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Updated ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `Updated ${diffHr}h ago`;
}

export const StaleDataBadge: React.FC<StaleDataBadgeProps> = ({
  timestamp,
  isUpdating = false,
  className = '',
}) => {
  if (isUpdating) {
    return (
      <span
        aria-live="polite"
        className={cn(
          'inline-flex items-center gap-1 text-[10px] font-bold text-accent animate-pulse',
          className,
        )}
      >
        <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-accent" />
        Updating...
      </span>
    );
  }

  if (!timestamp) return null;

  const time = typeof timestamp === 'number' ? timestamp : timestamp.getTime();
  const ageMin = (Date.now() - time) / 60000;
  const isStale = ageMin > 5;
  const isFresh = ageMin < 2;

  if (isStale) {
    return (
      <span
        aria-live="polite"
        className={cn('inline-flex items-center gap-1 text-[10px] font-bold text-accent', className)}
      >
        <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-accent" />
        {formatTimeAgo(timestamp)} (stale)
      </span>
    );
  }

  if (isFresh) {
    return (
      <span
        aria-live="polite"
        className={cn('inline-flex items-center gap-1 text-[10px] font-bold text-positive', className)}
      >
        <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-positive" />
        {formatTimeAgo(timestamp)}
      </span>
    );
  }

  return (
    <span
      aria-live="polite"
      className={cn('inline-flex items-center gap-1 text-[10px] text-gh-muted', className)}
    >
      {formatTimeAgo(timestamp)}
    </span>
  );
};
