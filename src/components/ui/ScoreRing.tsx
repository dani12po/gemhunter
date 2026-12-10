'use client';

import * as React from 'react';
import { cn } from '@/lib/cn';

/** Score 0-100 → color ring.
 *  0-33  = negative (red)
 *  34-66 = neutral  (muted)
 *  67-100 = positive (green)
 */
function ringColor(score: number): string {
  if (score <= 33) return 'var(--gh-red)';
  if (score <= 66) return 'var(--gh-muted)';
  return 'var(--gh-green)';
}

export interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
  label?: string;
}

export const ScoreRing: React.FC<ScoreRingProps> = ({
  score,
  size = 48,
  strokeWidth = 4,
  className,
  label,
}) => {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const color = ringColor(clamped);
  const fontSize = Math.max(8, Math.round(size * 0.26));

  // Animate from full offset (0%) to target offset on mount
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const animatedOffset = mounted ? offset : circumference;

  return (
    <span
      role="img"
      aria-label={label ?? `Score ${clamped} out of 100`}
      className={cn('inline-block', className)}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
        fill="none"
      >
        {/* track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          className="stroke-gh-raised"
        />
        {/* progress */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          stroke={color}
          strokeDasharray={circumference}
          strokeDashoffset={animatedOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.2,0.8,0.2,1)' }}
        />
        <text
          x={size / 2}
          y={size / 2}
          textAnchor="middle"
          dominantBaseline="central"
          fill={color}
          fontSize={fontSize}
          fontWeight="700"
          fontFamily="var(--font-mono), monospace"
        >
          {clamped}
        </text>
      </svg>
    </span>
  );
};
