/**
 * Shared subscription types — safe to import from both server and client code.
 * No server-only imports in this file.
 */

import type { SubscriptionPlan } from '../chain/types';

/** Plan definition as returned by GET /api/subscription/plans */
export interface PlanDefinition {
  id: SubscriptionPlan;
  displayName: string;
  priceUsd: string; // e.g. "4.99"
  periodDays: number; // 7 for Starter/Intro, 30 for Pro/Elite/Premium, 0 for Free
  aiRequestsPerDay: number;
  description: string;
  features: string[];
  isPopular?: boolean; // Pro = true
  note?: string; // e.g. Intro non-renewal notice
}

// ─── Plan naming migration (ADR-009) ─────────────────────────────────────────

/**
 * Legacy plan identifiers — used before owner naming decision (Phase 07).
 * Keep for backward compatibility with existing code that references these
 * strings. Do not use in new code — use PlanId instead.
 *
 * @deprecated Use PlanId.
 */
export type LegacyPlanId = 'free' | 'starter' | 'pro' | 'elite';

/**
 * Canonical plan identifiers per owner decision (ADR-009).
 * - 'free'    — $0, no expiry
 * - 'intro'   — was 'starter', $4.99 / 7 days
 * - 'pro'     — $19.99 / 30 days (unchanged)
 * - 'premium' — was 'elite', $99 / 30 days
 */
export type PlanId = 'free' | 'intro' | 'pro' | 'premium';

/**
 * Maps each legacy plan identifier to the canonical PlanId.
 * Use normalizePlanId() to perform the lookup safely at trust boundaries.
 */
export const PLAN_ALIAS: Record<LegacyPlanId, PlanId> = {
  free: 'free',
  starter: 'intro',
  pro: 'pro',
  elite: 'premium',
} as const;

/**
 * Normalize any plan string to a canonical PlanId.
 *
 * - Canonical names pass through unchanged.
 * - Legacy names are mapped via PLAN_ALIAS.
 * - Unknown strings fall back to 'free' (safe default).
 *
 * Use this at trust boundaries (API responses, session tokens, URL params)
 * to ensure the rest of the application always works with canonical names.
 *
 * @example
 * normalizePlanId('starter')  // → 'intro'
 * normalizePlanId('elite')    // → 'premium'
 * normalizePlanId('pro')      // → 'pro'
 * normalizePlanId('free')     // → 'free'
 * normalizePlanId('unknown')  // → 'free'
 */
export function normalizePlanId(id: string): PlanId {
  // Check canonical names first
  const canonical: PlanId[] = ['free', 'intro', 'pro', 'premium'];
  if ((canonical as string[]).includes(id)) return id as PlanId;

  // Check legacy aliases
  const legacy: LegacyPlanId[] = ['free', 'starter', 'pro', 'elite'];
  if ((legacy as string[]).includes(id)) return PLAN_ALIAS[id as LegacyPlanId];

  // Unknown → safe default
  return 'free';
}
