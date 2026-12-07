/**
 * Shared subscription types — safe to import from both server and client code.
 * No server-only imports in this file.
 */

import type { SubscriptionPlan } from '../chain/types';

/** Plan definition as returned by GET /api/subscription/plans */
export interface PlanDefinition {
  id:               SubscriptionPlan;
  displayName:      string;
  priceUsd:         string;    // e.g. "4.99"
  periodDays:       number;    // 7 for Starter, 30 for Pro/Elite, 0 for Free
  aiRequestsPerDay: number;
  description:      string;
  features:         string[];
  isPopular?:       boolean;   // Pro = true
  note?:            string;    // e.g. Starter non-renewal notice
}
