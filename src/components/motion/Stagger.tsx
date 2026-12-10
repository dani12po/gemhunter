'use client';

/**
 * Stagger — parent container that staggers children entry animations.
 * Wrap a list/grid with Stagger and each direct child with StaggerItem.
 */

import * as React from 'react';
import { motion } from 'motion/react';
import { stagger, fadeUp } from '@/lib/motion';
import { useReducedMotionSafe } from '@/lib/motion';
import { cn } from '@/lib/cn';

export interface StaggerProps {
  children: React.ReactNode;
  /** HTML tag to render as (defaults to div) */
  as?: keyof React.JSX.IntrinsicElements;
  className?: string;
  style?: React.CSSProperties;
}

export function Stagger({ children, as: Tag = 'div', className, style }: StaggerProps) {
  const reduced = useReducedMotionSafe();

  if (reduced) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const El = Tag as any;
    return <El className={className} style={style}>{children}</El>;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const MotionTag = motion(Tag as any);

  return (
    <MotionTag
      variants={stagger}
      initial="hidden"
      animate="visible"
      className={cn(className)}
      style={style}
    >
      {children}
    </MotionTag>
  );
}

export interface StaggerItemProps {
  children: React.ReactNode;
  /** HTML tag to render as (defaults to div) */
  as?: keyof React.JSX.IntrinsicElements;
  className?: string;
  style?: React.CSSProperties;
}

export function StaggerItem({ children, as: Tag = 'div', className, style }: StaggerItemProps) {
  const reduced = useReducedMotionSafe();

  if (reduced) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const El = Tag as any;
    return <El className={className} style={style}>{children}</El>;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const MotionTag = motion(Tag as any);

  return (
    <MotionTag
      variants={fadeUp}
      style={{ willChange: 'opacity, transform', ...style }}
      className={cn(className)}
    >
      {children}
    </MotionTag>
  );
}
