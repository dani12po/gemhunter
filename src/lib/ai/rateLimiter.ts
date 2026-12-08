// In-memory per-wallet/IP rate limiter with UTC midnight daily reset.
// No database, no localStorage — module-level Map only.
// Entries older than 24 h are pruned on access.

import type { AiPlan, AiRequestContext } from './types';

export const DAILY_QUOTAS: Record<AiPlan, number> = {
  free: 3,
  starter: 20,
  pro: 100,
  elite: 400,
};

interface QuotaEntry {
  used: number;
  resetAt: number; // next UTC midnight in ms
}

const store = new Map<string, QuotaEntry>();

/** Returns the next UTC midnight timestamp in ms. */
function nextUtcMidnight(): number {
  const now = new Date();
  const midnight = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
  );
  return midnight.getTime();
}

/** Prune entries that have already passed their reset time. */
function prune(): void {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (now >= entry.resetAt) {
      store.delete(key);
    }
  }
}

function getOrCreate(identifier: string, _plan: AiPlan): QuotaEntry {
  prune();
  const now = Date.now();
  let entry = store.get(identifier);
  if (!entry || now >= entry.resetAt) {
    entry = { used: 0, resetAt: nextUtcMidnight() };
    store.set(identifier, entry);
  }
  return entry;
}

export interface QuotaResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * Check whether the identifier is within quota WITHOUT consuming.
 */
export function checkQuota(
  context: AiRequestContext,
  identifier: string
): QuotaResult {
  const plan = context.plan;
  const limit = DAILY_QUOTAS[plan];
  const entry = getOrCreate(identifier, plan);
  const remaining = Math.max(limit - entry.used, 0);
  return {
    allowed: entry.used < limit,
    remaining,
    resetAt: entry.resetAt,
  };
}

/**
 * Consume one quota unit. Call only after checkQuota confirms allowed.
 */
export function consumeQuota(
  context: AiRequestContext,
  identifier: string
): void {
  const plan = context.plan;
  const entry = getOrCreate(identifier, plan);
  entry.used += 1;
}

export class RateLimiter {
  checkQuota(context: AiRequestContext, identifier: string): QuotaResult {
    return checkQuota(context, identifier);
  }

  consumeQuota(context: AiRequestContext, identifier: string): void {
    consumeQuota(context, identifier);
  }
}

/** Singleton instance. */
export const rateLimiter = new RateLimiter();

/** TEST-ONLY: clears all quota state for test isolation. */
export function _resetAll(): void {
  store.clear();
}
