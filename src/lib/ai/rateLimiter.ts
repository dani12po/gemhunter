// AI daily rate limiter (P06 Task 7) — now backed by the unified
// DailyQuotaLedger (P01 counter store) instead of a private Map.
// Daily reset: UTC midnight. No database, no localStorage.
//
// Key convention: quota:ai:{identifier}:{yyyy-mm-dd}

import type { AiRequestContext } from './types';
import { AI_DAILY_QUOTAS } from '../quota-limits';
import { DailyQuotaLedger } from '../quota/dailyLedger';

export const DAILY_QUOTAS = AI_DAILY_QUOTAS;

const ledger = new DailyQuotaLedger();

function keyBase(identifier: string): string {
  return `quota:ai:${identifier}`;
}

export interface QuotaResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * Check whether the identifier is within quota WITHOUT consuming.
 */
export async function checkQuota(
  context: AiRequestContext,
  identifier: string,
): Promise<QuotaResult> {
  const limit = DAILY_QUOTAS[context.plan];
  const s = await ledger.check(keyBase(identifier), limit, 1);
  return { allowed: s.allowed, remaining: s.remaining, resetAt: s.resetAt };
}

/**
 * Consume one quota unit. Call only after checkQuota confirms allowed.
 */
export async function consumeQuota(
  context: AiRequestContext,
  identifier: string,
): Promise<void> {
  await ledger.consume(keyBase(identifier), DAILY_QUOTAS[context.plan], 1);
}

export class RateLimiter {
  async checkQuota(context: AiRequestContext, identifier: string): Promise<QuotaResult> {
    return checkQuota(context, identifier);
  }

  async consumeQuota(context: AiRequestContext, identifier: string): Promise<void> {
    await consumeQuota(context, identifier);
  }
}

/** Singleton instance. */
export const rateLimiter = new RateLimiter();

/** TEST-ONLY: clears all quota state for test isolation. */
export function _resetAll(): void {
  ledger.reset();
}
