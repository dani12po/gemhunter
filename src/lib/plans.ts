/**
 * src/lib/plans.ts
 *
 * Single source of truth for plan display names, planned prices, and plan
 * ranking (P06). Internal plan ids stay stable (legacy 'starter'/'elite'
 * remain in SubscriptionPlan); only DISPLAY names change per ADR-009.
 *
 * Paid plans are PLANNED only — no payment flow exists (R3: no fake flows).
 * Every paid plan carries the note 'Planned — payments not live'.
 *
 * Safe to import from client and server code.
 */

import { normalizePlanId } from './subscription/types';

export interface PlanDisplayInfo {
  /** User-facing plan name (Free / Intro / Pro / Premium). */
  name: string;
  /** Planned price label, null for the free plan. */
  price: string | null;
  /** Planned billing period, null for the free plan. */
  period: string | null;
  /** Honesty note — payments are not live. */
  note?: string;
}

export const PLAN_DISPLAY: Record<'free' | 'intro' | 'pro' | 'premium', PlanDisplayInfo> = {
  free: { name: 'Free', price: null, period: null },
  intro: { name: 'Intro', price: '$4.99', period: '7 days', note: 'Planned — payments not live' },
  pro: { name: 'Pro', price: '$19.99', period: '30 days', note: 'Planned — payments not live' },
  premium: { name: 'Premium', price: '$99', period: '30 days', note: 'Planned — payments not live' },
} as const;

/**
 * Display info for any plan string (canonical or legacy id).
 * Unknown ids resolve to the Free plan.
 */
export function planDisplay(planId: string): PlanDisplayInfo {
  const canonical = normalizePlanId(planId);
  return PLAN_DISPLAY[canonical];
}

/**
 * Display NAME for any plan id (canonical or legacy).
 * Use everywhere a plan name is rendered — never raw ids.
 */
export function planName(planId: string): string {
  return planDisplay(planId).name;
}

// ─── Plan ranking (for entitlement checks) ──────────────────────────────────

/** Rank by entitlement power. Legacy ids map onto their canonical rank. */
const PLAN_RANK: Record<string, number> = {
  free: 0,
  intro: 1,
  starter: 1,
  pro: 2,
  elite: 3,
  premium: 3,
};

/**
 * True when `currentPlan` (any id, legacy or canonical) is at or above the
 * `minPlan` requirement of a premium feature.
 */
export function planSatisfies(currentPlan: string, minPlan: string): boolean {
  const currentRank = PLAN_RANK[currentPlan] ?? 0;
  const minRank = PLAN_RANK[normalizePlanId(minPlan)] ?? 0;
  return currentRank >= minRank;
}
