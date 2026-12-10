/**
 * src/lib/entitlements/gate.ts
 *
 * Premium gate middleware for existing API routes (P06 Task 4).
 *
 * Access to a premium payload requires ONE of:
 *   1. A paid plan — verified from a valid Bearer entitlement proof
 *      (server-side; the UI never decides entitlement).
 *   2. A valid signed trial grant in the X-Grant header, matching the
 *      route's feature (and resource when provided).
 *
 * Everything else gets 402 TRIAL_REQUIRED. Fail closed.
 *
 * Server-only. Never import from client components.
 */

import { NextResponse } from 'next/server';
import { verifyProof } from '@/lib/subscription/verifier';
import { verifyGrant } from './grantVerifier';
import { PREMIUM_FEATURES, type PremiumFeatureId } from './features';
import { planSatisfies } from '@/lib/plans';
import type { AiPlan } from '@/lib/ai/types';

export interface RequestedPlan {
  /** Verified plan ('free' when no valid proof). */
  plan: AiPlan;
  /** Verified wallet address, when a proof was supplied. */
  sub: string | null;
}

/** Resolve the caller's plan from a Bearer entitlement proof. */
export function getRequestedPlan(request: Request): RequestedPlan {
  const auth = request.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) {
    const verified = verifyProof(auth.slice(7));
    if (verified) {
      return { plan: verified.plan as AiPlan, sub: verified.sub };
    }
  }
  return { plan: 'free', sub: null };
}

export type GateResult =
  | { ok: true; via: 'plan' | 'grant' }
  | { ok: false; reason: 'plan_required' };

/**
 * Check premium access for a feature. Call before returning any
 * premium payload.
 */
export function checkPremiumAccess(
  request: Request,
  feature: PremiumFeatureId,
  resourceKey?: string,
): GateResult {
  const { plan } = getRequestedPlan(request);

  if (planSatisfies(plan, PREMIUM_FEATURES[feature].minPlan)) {
    return { ok: true, via: 'plan' };
  }

  const grant = request.headers.get('x-grant');
  if (grant && verifyGrant(grant, feature, resourceKey)) {
    return { ok: true, via: 'grant' };
  }

  return { ok: false, reason: 'plan_required' };
}

/**
 * Build the 402 TRIAL_REQUIRED response for a gated route.
 * Never includes premium data.
 */
export function trialRequiredResponse(
  feature: PremiumFeatureId,
  extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json(
    {
      error: 'TRIAL_REQUIRED',
      feature,
      remaining: 0,
      ...extra,
    },
    { status: 402 },
  );
}

/**
 * Convenience: gate a route. Returns the 402 response when access is
 * denied, null when allowed.
 */
export function gatePremiumRoute(
  request: Request,
  feature: PremiumFeatureId,
  resourceKey?: string,
): NextResponse | null {
  const result = checkPremiumAccess(request, feature, resourceKey);
  if (result.ok) return null;
  return trialRequiredResponse(feature, {
    lockedMessage: PREMIUM_FEATURES[feature].lockedMessage,
  });
}
