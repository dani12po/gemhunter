/**
 * src/lib/quota/dailyLedger.ts
 *
 * Unified daily-quota ledger backed by the P01 counter store (P06 Task 7).
 *
 * Replaces the separate per-module Maps in ai/rateLimiter.ts and
 * mcp/quota.ts — AI (web) and MCP now keep their counters in the same
 * durable store with a shared key convention:
 *
 *   quota:ai:{identity}:{yyyy-mm-dd}
 *   quota:mcp:{identity}:{yyyy-mm-dd}
 *
 * Daily reset at UTC midnight (the date segment rolls over, and the
 * counter window is aligned to the same midnight).
 *
 * Server-only. Never import from client components.
 */

import type { CounterStore } from '@/lib/counters';
import { createCounterStoreInstance } from '@/lib/counters';

export interface DailyQuotaStatus {
  used: number;
  remaining: number;
  resetAt: number; // Unix ms — next UTC midnight
}

function utcDateKey(d = new Date()): string {
  return d.toISOString().slice(0, 10); // yyyy-mm-dd
}

function nextUtcMidnightMs(now = Date.now()): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}

export class DailyQuotaLedger {
  private store: CounterStore;

  constructor(store?: CounterStore) {
    this.store = store ?? createCounterStoreInstance();
  }

  /**
   * Read current status for an identity under a limit.
   * Read-only — never consumes.
   */
  async status(keyBase: string, limit: number): Promise<DailyQuotaStatus> {
    const key = `${keyBase}:${utcDateKey()}`;
    try {
      const s = await this.store.get(key);
      const used = s.used;
      return {
        used,
        remaining: Math.max(limit - used, 0),
        resetAt: s.resetAt || nextUtcMidnightMs(),
      };
    } catch {
      // Fail closed: an unreadable counter reports the quota as exhausted
      return { used: limit, remaining: 0, resetAt: nextUtcMidnightMs() };
    }
  }

  /**
   * Check whether `cost` more units fit under the limit. Read-only.
   */
  async check(keyBase: string, limit: number, cost: number): Promise<DailyQuotaStatus & { allowed: boolean }> {
    const s = await this.status(keyBase, limit);
    return { ...s, allowed: s.used + cost <= limit };
  }

  /**
   * Consume `cost` units. Call only after check() returned allowed=true.
   */
  async consume(keyBase: string, limit: number, cost: number): Promise<void> {
    const key = `${keyBase}:${utcDateKey()}`;
    const windowMs = Math.max(1, nextUtcMidnightMs() - Date.now());
    for (let i = 0; i < cost; i++) {
      const r = await this.store.incrementIfBelow(key, limit, windowMs);
      if (!r.allowed) return; // hard stop at the limit
    }
  }

  /** TEST-ONLY: swap in a fresh store (clears this ledger's state only). */
  reset(): void {
    this.store = createCounterStoreInstance();
  }
}
