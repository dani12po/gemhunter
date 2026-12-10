'use client';

/**
 * Pressable — button/element wrapper with press feedback (scale down on tap).
 * Skipped when prefers-reduced-motion is set.
 */

import * as React from 'react';
import { motion } from 'motion/react';
import { useReducedMotionSafe } from '@/lib/motion';
import { cn } from '@/lib/cn';

export interface PressableProps {
  children: React.ReactNode;
  /** HTML tag to render as (defaults to div) */
  as?: keyof React.JSX.IntrinsicElements;
  scale?: number;
  className?: string;
  style?: React.CSSProperties;
  onClick?: React.MouseEventHandler;
}

export function Pressable({
  children,
  as: Tag = 'div',
  scale = 0.96,
  className,
  style,
  onClick,
}: PressableProps) {
  const reduced = useReducedMotionSafe();

  if (reduced) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const El = Tag as any;
    return (
      <El className={className} style={style} onClick={onClick}>
        {children}
      </El>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const MotionTag = motion(Tag as any);

  return (
    <MotionTag
      whileTap={{ scale }}
      transition={{ duration: 0.1 }}
      style={{ willChange: 'transform', ...style }}
      className={cn(className)}
      onClick={onClick}
    >
      {children}
    </MotionTag>
  );
}
