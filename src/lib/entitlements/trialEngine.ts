/**
 * src/lib/entitlements/trialEngine.ts
 *
 * Server-enforced trial engine (P06 Task 3).
 *
 * Identity layers (in priority order):
 *   1. Bearer entitlement proof → wallet-bound identity + verified plan
 *   2. Signed visitor cookie (vh_id) → cookie identity
 *   3. Coarse IP hash → secondary limiter (abuse-resistance, NOT identity)
 *
 * Counters (durable via P01 counter store, lifetime window):
 *   - trial:{feature}:{identity}        — lifetime uses (default 2)
 *   - trial:ip:{feature}:{ipHash}       — secondary IP limiter (24h window)
 *   - trial:grant:{feature}:{identity}:{resource} — 10-min dedup window
 *
 * Fail closed: on any counter error, a free-plan caller is denied.
 * Never returns premium data itself — only the access decision + grant.
 *
 * Server-only. Never import from client components.
 */

import { getCounterStore } from '@/lib/counters';
import { resolveVisitorId, hashIp } from '@/lib/security/visitorId';
import { verifyProof } from '@/lib/subscription/verifier';
import {
  PREMIUM_FEATURES,
  PREMIUM_FEATURE_IDS,
  trialUsesFor,
  isPremiumFeatureId,
  type PremiumFeatureId,
} from './features';
import { planSatisfies } from '@/lib/plans';
import { createGrant } from './grantVerifier';
import type { AiPlan } from '@/lib/ai/types';

const IP_LIMIT_MULTIPLIER = 3; // IP cap = trialUses × 3 per 24h (NAT leniency)
const GRANT_DEDUP_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const IP_WINDOW_MS = 24 * 60 * 60 * 1000;
const RESOURCE_KEY_MAX_LEN = 128;

export interface TrialIdentity {
  /** Counter key fragment: 'wallet:<addr>' or 'visitor:<id>'. */
  identityKey: string;
  /** Visitor cookie id (also used to sign grants). */
  visitorId: string;
  /** Set-Cookie header when a new visitor cookie was issued. */
  setCookieHeader?: string;
  /** Verified plan (from Bearer proof) — 'free' otherwise. */
  plan: AiPlan;
  /** Coarse IP hash for the secondary limiter. */
  ipHash: string;
}

/**
 * Resolve the trial identity for a request.
 * Bearer proof wins; otherwise the signed visitor cookie; IP hash is
 * always computed as the secondary limiter.
 */
export async function resolveTrialIdentity(request: Request): Promise<TrialIdentity> {
  // 1. Bearer entitlement proof
  const auth = request.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) {
    const verified = verifyProof(auth.slice(7));
    if (verified) {
      const ipHash = await hashIp(ipOf(request));
      return {
        identityKey: `wallet:${verified.sub}`,
        visitorId: `wallet:${verified.sub}`,
        plan: verified.plan as AiPlan,
        ipHash,
      };
    }
  }

  // 2. Visitor cookie (creates + signs a new id when absent/tampered)
  const visitor = await resolveVisitorId(request);
  const ipHash = await hashIp(ipOf(request));
  return {
    identityKey: `visitor:${visitor ? visitor.id : 'anon'}`,
    visitorId: visitor ? visitor.id : 'anon',
    setCookieHeader: visitor?.setCookieHeader,
    plan: 'free',
    ipHash,
  };
}

function ipOf(request: Request): string {
  // Minimal extraction for the IP-hash limiter — reuse the trust model
  // from security/rateLimit would require its heavier machinery; the
  // coarse hash only needs *a* stable per-request value.
  const real = request.headers.get('x-real-ip');
  if (real) return real.trim();
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[fwd.split(',').length - 1].trim();
  return 'unknown';
}

export interface ConsumeResult {
  allowed: boolean;
  mode: 'trial' | 'plan' | 'locked';
  /** Trial uses left after this call (null under a paid plan). */
  remaining: number | null;
  used?: number;
  /** Signed grant token (present when allowed and plan is not paid). */
  grant?: string;
  grantExpiresAt?: number;
  /** Internal error marker — always denied for free plans. */
  error?: string;
}

/**
 * Consume one trial use for a feature.
 *
 * - Paid plan (verified) → always allowed, counters untouched.
 * - Same feature+resource within 10 minutes → re-grant, no burn.
 * - Otherwise atomically consume from the identity counter (IP-limited).
 */
export async function consumeTrial(
  identity: TrialIdentity,
  feature: PremiumFeatureId,
  resourceKey: string,
): Promise<ConsumeResult> {
  const def = PREMIUM_FEATURES[feature];
  const trialUses = trialUsesFor(feature);

  // 1. Plan check first — paid users never touch trial counters
  if (planSatisfies(identity.plan, def.minPlan)) {
    return { allowed: true, mode: 'plan', remaining: null };
  }

  const store = getCounterStore();
  const dedupKey = `trial:grant:${feature}:${identity.identityKey}:${resourceKey}`;

  try {
    // 2. Dedup: same feature+resource within the 10-minute grant window
    const dedup = await store.get(dedupKey);
    if (dedup.used > 0 && dedup.resetAt > Date.now()) {
      // Re-open without burning a use
      const { token, expiresAt } = createGrant(feature, resourceKey, identity.visitorId);
      const status = await store.get(`trial:${feature}:${identity.identityKey}`);
      return {
        allowed: true,
        mode: 'trial',
        remaining: Math.max(trialUses - status.used, 0),
        used: status.used,
        grant: token,
        grantExpiresAt: expiresAt,
      };
    }

    // 3. Secondary IP limiter — check BEFORE burning the identity use
    //    (a NAT-shared IP must not cause identity burns that grant nothing).
    const ipStatus = await store.get(`trial:ip:${feature}:${identity.ipHash}`);
    if (ipStatus.used >= trialUses * IP_LIMIT_MULTIPLIER) {
      const used = (await store.get(`trial:${feature}:${identity.identityKey}`)).used;
      return { allowed: false, mode: 'locked', remaining: Math.max(trialUses - used, 0), used };
    }

    // 4. Consume from the identity counter (atomic)
    const result = await store.incrementIfBelow(
      `trial:${feature}:${identity.identityKey}`,
      trialUses,
      null,
    );

    if (!result.allowed) {
      return { allowed: false, mode: 'locked', remaining: 0, used: result.used };
    }

    // 5. Secondary IP limiter (best-effort; identity counter stays the
    //    source of truth for "used").
    await store.incrementIfBelow(
      `trial:ip:${feature}:${identity.ipHash}`,
      trialUses * IP_LIMIT_MULTIPLIER,
      IP_WINDOW_MS,
    );

    // 6. Open the 10-minute dedup window + issue the grant
    await store.incrementIfBelow(dedupKey, 1, GRANT_DEDUP_WINDOW_MS);
    const { token, expiresAt } = createGrant(feature, resourceKey, identity.visitorId);

    return {
      allowed: true,
      mode: 'trial',
      remaining: result.remaining,
      used: result.used,
      grant: token,
      grantExpiresAt: expiresAt,
    };
  } catch (err) {
    // Fail closed: counter outage + free plan → deny premium access
    return {
      allowed: false,
      mode: 'locked',
      remaining: 0,
      error: err instanceof Error ? err.message : 'counter_error',
    };
  }
}

export interface FeatureStatus {
  used: number;
  remaining: number;
  mode: 'plan' | 'trial' | 'locked';
}

/**
 * Read trial status for every feature for this identity.
 * Read-only — never consumes.
 */
export async function trialStatus(identity: TrialIdentity): Promise<{
  features: Record<string, FeatureStatus>;
  plan: AiPlan;
}> {
  const store = getCounterStore();
  const features: Record<string, FeatureStatus> = {};

  for (const featureId of PREMIUM_FEATURE_IDS) {
    const def = PREMIUM_FEATURES[featureId];
    const trialUses = trialUsesFor(featureId);

    if (planSatisfies(identity.plan, def.minPlan)) {
      features[featureId] = { used: 0, remaining: trialUses, mode: 'plan' };
      continue;
    }

    try {
      const status = await store.get(`trial:${featureId}:${identity.identityKey}`);
      const used = status.used;
      features[featureId] = {
        used,
        remaining: Math.max(trialUses - used, 0),
        mode: used < trialUses ? 'trial' : 'locked',
      };
    } catch {
      // Counter outage — fail closed
      features[featureId] = { used: trialUses, remaining: 0, mode: 'locked' };
    }
  }

  return { features, plan: identity.plan };
}

/** Validate the request body shape for /api/trial/consume. */
export function parseConsumeBody(
  body: unknown,
): { feature: PremiumFeatureId; resourceKey: string } | { error: string } {
  if (typeof body !== 'object' || body === null) return { error: 'Invalid body' };
  const { feature, resourceKey } = body as Record<string, unknown>;
  if (!isPremiumFeatureId(feature)) return { error: 'Unknown feature' };
  if (typeof resourceKey !== 'string' || resourceKey.length === 0) {
    return { error: 'resourceKey required' };
  }
  if (resourceKey.length > RESOURCE_KEY_MAX_LEN) return { error: 'resourceKey too long' };
  return { feature, resourceKey };
}
