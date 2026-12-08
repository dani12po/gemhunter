'use client';

import React from 'react';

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
        className={`inline-flex items-center gap-1 text-[10px] font-bold text-gem-amber animate-pulse ${className}`}
      >
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-gem-amber" />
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
        className={`inline-flex items-center gap-1 text-[10px] font-bold text-gem-amber ${className}`}
      >
        <span>⚠</span>
        {formatTimeAgo(timestamp)} (stale)
      </span>
    );
  }

  if (isFresh) {
    return (
      <span
        className={`inline-flex items-center gap-1 text-[10px] font-bold text-gem-green ${className}`}
      >
        <span>●</span>
        {formatTimeAgo(timestamp)}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 text-[10px] text-gem-muted ${className}`}>
      {formatTimeAgo(timestamp)}
    </span>
  );
};
