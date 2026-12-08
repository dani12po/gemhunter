'use client';

import React from 'react';
import { Skeleton } from '../ui/Skeleton';

export const TokenSkeleton: React.FC = () => {
  return (
    <div
      className="bg-gem-card border border-gem-border animate-pulse"
      style={{ borderTop: '2px solid #444444' }}
    >
      {/* Card header area */}
      <div className="flex items-center justify-between px-3 py-2 bg-gem-card-hover border-b border-gem-border-subtle gap-2">
        <div className="flex items-center gap-2 flex-1">
          <Skeleton variant="rect" width="28px" height="28px" />
          <div className="flex flex-col gap-1 flex-1">
            <Skeleton variant="line" width="80px" height="12px" />
            <Skeleton variant="line" width="48px" height="10px" />
          </div>
        </div>
        <Skeleton variant="rect" width="64px" height="22px" />
      </div>

      {/* Risk row */}
      <div className="px-3 py-1.5 border-b border-gem-border-subtle">
        <Skeleton variant="line" width="120px" height="10px" />
      </div>

      {/* 3×2 data grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 0,
          borderBottom: '1px solid #333',
        }}
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="px-2.5 py-1.5 border-r border-gem-border-subtle">
            <Skeleton variant="line" width="36px" height="8px" className="mb-1" />
            <Skeleton variant="line" width="56px" height="12px" />
          </div>
        ))}
      </div>

      {/* Footer / address bar */}
      <div className="flex items-center justify-between px-2.5 py-1.5 bg-gem-surface">
        <Skeleton variant="line" width="120px" height="10px" />
        <Skeleton variant="line" width="56px" height="10px" />
      </div>
    </div>
  );
};
