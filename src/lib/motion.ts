/**
 * GEM HUNTER — Motion system (P02)
 *
 * Shared variants, durations, easings, and hooks for all animated components.
 * All animation uses transform/opacity only — no layout-triggering properties.
 *
 * NOTE: Do not animate lists > 50 rows beyond the first viewport.
 * For virtualized lists (@tanstack/react-virtual), use CSS class-based flash
 * animations (animate-flash-amber) rather than JS-driven motion per row.
 */

'use client';

import { useEffect, useState } from 'react';
import type { Variants } from 'motion/react';

/* ── Durations (ms) — mirrors tokens.css --duration-* ── */
export const DURATION = {
  fast: 0.12,    // 120 ms — micro-interactions, hover
  normal: 0.2,   // 200 ms — most transitions
  slow: 0.32,    // 320 ms — page/route transitions
  spring: 0.5,   // spring-based feel
} as const;

/* ── Easings — mirrors tokens.css --ease-* ── */
export const EASING = {
  default: [0.2, 0.8, 0.2, 1] as const,
  in:      [0.4, 0, 1, 1]     as const,
  out:     [0, 0, 0.2, 1]     as const,
  spring:  [0.34, 1.56, 0.64, 1] as const, // slight overshoot
} as const;

/* ── Shared variants ── */

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: DURATION.normal, ease: EASING.out } },
  exit:   { opacity: 0, transition: { duration: DURATION.fast, ease: EASING.in } },
};

export const fadeUp: Variants = {
  hidden:  { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: DURATION.slow, ease: EASING.out } },
  exit:    { opacity: 0, y: -6, transition: { duration: DURATION.fast, ease: EASING.in } },
};

export const scaleIn: Variants = {
  hidden:  { opacity: 0, scale: 0.95 },
  visible: { opacity: 1, scale: 1, transition: { duration: DURATION.normal, ease: EASING.out } },
  exit:    { opacity: 0, scale: 0.97, transition: { duration: DURATION.fast, ease: EASING.in } },
};

export const springSoft: Variants = {
  hidden:  { opacity: 0, scale: 0.9, y: 8 },
  visible: {
    opacity: 1, scale: 1, y: 0,
    transition: { type: 'spring', stiffness: 260, damping: 20 },
  },
  exit: { opacity: 0, scale: 0.95, transition: { duration: DURATION.fast } },
};

export const stagger: Variants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.06 } },
};

/* ── Reduced-motion hook ── */

/**
 * Returns true when the user prefers reduced motion.
 * Falls back to false on SSR (server renders full animation markup;
 * the client will immediately re-hydrate and suppress if needed).
 */
export function useReducedMotionSafe(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return reduced;
}
