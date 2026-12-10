'use client';

/**
 * HoverLift — card wrapper that lifts on hover with a subtle glow.
 * Uses transform/opacity only. Skipped when prefers-reduced-motion is set.
 */

import * as React from 'react';
import { motion } from 'motion/react';
import { useReducedMotionSafe } from '@/lib/motion';
import { cn } from '@/lib/cn';

export interface HoverLiftProps {
  children: React.ReactNode;
  /** Which glow color to show on hover */
  glow?: 'amber' | 'green' | 'red' | 'none';
  className?: string;
  style?: React.CSSProperties;
}

const GLOW_SHADOW: Record<string, string> = {
  amber: 'var(--shadow-md), var(--glow-amber)',
  green: 'var(--shadow-md), var(--glow-green)',
  red:   'var(--shadow-md), var(--glow-red)',
  none:  'var(--shadow-md)',
};

export function HoverLift({ children, glow = 'amber', className, style }: HoverLiftProps) {
  const reduced = useReducedMotionSafe();

  if (reduced) {
    return <div className={cn(className)} style={style}>{children}</div>;
  }

  return (
    <motion.div
      whileHover={{
        y: -3,
        boxShadow: GLOW_SHADOW[glow] ?? GLOW_SHADOW.none,
        transition: { duration: 0.15, ease: [0.2, 0.8, 0.2, 1] },
      }}
      style={{ willChange: 'transform, box-shadow', ...style }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}
