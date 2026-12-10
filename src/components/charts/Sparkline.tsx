'use client';

import * as React from 'react';

interface SparklineProps {
  /** Array of close prices (most recent last). */
  prices: number[];
  width?: number;
  height?: number;
  className?: string;
}

/**
 * Tiny inline SVG sparkline for scanner rows.
 * No external library — pure SVG path.
 * Shows last 24 candle close prices by default.
 */
export function Sparkline({ prices, width = 80, height = 24, className }: SparklineProps) {
  if (!prices || prices.length < 2) {
    return <span className="text-xs text-gh-muted">—</span>;
  }

  const pts = prices.slice(-24);
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const range = max - min || 1;

  const stepX = width / (pts.length - 1);
  const pathD = pts
    .map((p, i) => {
      const x = i * stepX;
      const y = height - ((p - min) / range) * (height - 2) - 1;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const isUp = pts[pts.length - 1] >= pts[0];
  const color = isUp ? 'var(--gh-green)' : 'var(--gh-red)';

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className={className}
    >
      <path d={pathD} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
