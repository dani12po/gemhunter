'use client';

import * as React from 'react';
import { cn } from '@/lib/cn';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

const LEVEL_CONFIG: Record<
  RiskLevel,
  { label: string; fill: number; barClass: string; textClass: string }
> = {
  low:      { label: 'Low',      fill: 25,  barClass: 'bg-positive',         textClass: 'text-positive' },
  medium:   { label: 'Medium',   fill: 50,  barClass: 'bg-accent',           textClass: 'text-accent' },
  high:     { label: 'High',     fill: 75,  barClass: 'bg-negative',         textClass: 'text-negative' },
  critical: { label: 'Critical', fill: 100, barClass: 'bg-negative',         textClass: 'text-negative' },
};

export interface RiskMeterProps {
  level: RiskLevel;
  className?: string;
  showLabel?: boolean;
}

export const RiskMeter: React.FC<RiskMeterProps> = ({
  level,
  className,
  showLabel = true,
}) => {
  const cfg = LEVEL_CONFIG[level];

  return (
    <span
      role="meter"
      aria-label={`Risk level: ${cfg.label}`}
      aria-valuenow={cfg.fill}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('inline-flex flex-col gap-1', className)}
    >
      <span className="relative h-1.5 w-full overflow-hidden rounded-full bg-gh-raised">
        <span
          className={cn('absolute inset-y-0 left-0 rounded-full transition-all duration-300', cfg.barClass)}
          style={{ width: `${cfg.fill}%` }}
          aria-hidden="true"
        />
      </span>
      {showLabel && (
        <span className={cn('text-xs font-semibold', cfg.textClass)}>{cfg.label}</span>
      )}
    </span>
  );
};
