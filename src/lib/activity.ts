/**
 * Recent on-chain activity log — client-side, localStorage-backed (zod schema).
 *
 * Scope (R3 / privacy):
 * - Stores ONLY: activity type, transaction signature, timestamp, and a short label.
 * - No wallet addresses, amounts, mints, or any sensitive data.
 * - Max 20 entries (oldest dropped).
 */

import { z } from 'zod';
import { storageGet, storageSet } from './storage';

const ACTIVITY_KEY = 'gem_activity_v1';
export const MAX_ACTIVITY_ENTRIES = 20;

export type ActivityType = 'swap' | 'create-token' | 'burn-lp' | 'add-liquidity';

export const ActivitySchema = z.object({
  type: z.enum(['swap', 'create-token', 'burn-lp', 'add-liquidity']),
  signature: z.string().min(32).max(128),
  label: z.string().max(60),
  createdAt: z.number().int().nonnegative(),
});

export const ActivityLogSchema = z.array(ActivitySchema).max(MAX_ACTIVITY_ENTRIES);

export type ActivityEntry = z.infer<typeof ActivitySchema>;

/** Read the activity log (returns [] when absent or corrupt). */
export function getRecentActivity(): ActivityEntry[] {
  return storageGet(ACTIVITY_KEY, ActivityLogSchema, []);
}

/**
 * Append an activity entry. Invalid input (bad signature, etc.) is ignored —
 * logging must never break a transaction success flow.
 */
export function logActivity(
  type: ActivityType,
  signature: string,
  label: string,
): boolean {
  const entry: ActivityEntry = {
    type,
    signature,
    label: label.slice(0, 60),
    createdAt: Date.now(),
  };
  const parsed = ActivitySchema.safeParse(entry);
  if (!parsed.success) return false;

  const next = [parsed.data, ...getRecentActivity()].slice(0, MAX_ACTIVITY_ENTRIES);
  return storageSet(ACTIVITY_KEY, ActivityLogSchema, next);
}

/** Clear the activity log (used by Settings › Clear local data). */
export function clearActivity(): void {
  storageSet(ACTIVITY_KEY, ActivityLogSchema, []);
}
