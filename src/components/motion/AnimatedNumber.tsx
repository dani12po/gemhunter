'use client';

/**
 * AnimatedNumber — displays a number with a count-up/down animation.
 * Flashes green when value increases, red when it decreases.
 * Uses tabular-nums font for stable layout.
 * Falls back to plain display when prefers-reduced-motion is active.
 */

import * as React from 'react';
import { useReducedMotionSafe } from '@/lib/motion';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/formatNumber';

export interface AnimatedNumberProps {
  value: number;
  /** Format function — defaults to formatNumber (K/M/B abbreviation) */
  format?: (v: number) => string;
  className?: string;
  /** Show green/red flash on change */
  flash?: boolean;
  /** Duration of count animation in ms */
  duration?: number;
}

type FlashState = 'none' | 'green' | 'red';

export function AnimatedNumber({
  value,
  format = formatNumber,
  className,
  flash = true,
  duration = 400,
}: AnimatedNumberProps) {
  const reduced = useReducedMotionSafe();
  const [displayed, setDisplayed] = React.useState(value);
  const [flashState, setFlashState] = React.useState<FlashState>('none');
  const prevRef = React.useRef(value);
  const rafRef = React.useRef<number>(0);
  const startRef = React.useRef<number>(0);

  React.useEffect(() => {
    const prev = prevRef.current;
    const target = value;
    prevRef.current = target;

    if (prev === target) return;

    if (flash) {
      setFlashState(target > prev ? 'green' : 'red');
      const t = window.setTimeout(() => setFlashState('none'), 600);
      return () => window.clearTimeout(t);
    }
  }, [value, flash]);

  React.useEffect(() => {
    if (reduced) {
      setDisplayed(value);
      return;
    }
    const start = displayed;
    const delta = value - start;
    if (delta === 0) return;

    cancelAnimationFrame(rafRef.current);
    startRef.current = performance.now();

    function tick(now: number) {
      const elapsed = now - startRef.current;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out quad
      const eased = 1 - (1 - progress) * (1 - progress);
      setDisplayed(start + delta * eased);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setDisplayed(value);
      }
    }

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration, reduced]);

  return (
    <span
      className={cn(
        'tabular-nums transition-colors duration-300',
        flashState === 'green' && 'text-positive',
        flashState === 'red' && 'text-negative',
        className,
      )}
    >
      {format(displayed)}
    </span>
  );
}

