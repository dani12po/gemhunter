// MCP per-wallet daily quota manager — in-memory, UTC midnight reset.
// Mirrors the structure of src/lib/ai/rateLimiter.ts.
// Server-only module. Never import from client components.

import type { AiPlan } from '../ai/types';

const MCP_DAILY_QUOTAS: Record<AiPlan, number> = {
  free:    10,
  starter: 100,
  pro:     1000,
  elite:   5000,
};

interface QuotaEntry {
  used: number;
  resetAt: number; // next UTC midnight in ms
}

const store = new Map<string, QuotaEntry>();

function nextUtcMidnight(): number {
  const now = new Date();
  const midnight = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );
  return midnight.getTime();
}

function prune(): void {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (now >= entry.resetAt) {
      store.delete(key);
    }
  }
}

function getOrCreate(walletAddress: string): QuotaEntry {
  prune();
  const now = Date.now();
  let entry = store.get(walletAddress);
  if (!entry || now >= entry.resetAt) {
    entry = { used: 0, resetAt: nextUtcMidnight() };
    store.set(walletAddress, entry);
  }
  return entry;
}

export interface McpQuotaResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  limit: number;
}

export class McpQuotaManager {
  /**
   * Pre-flight check: returns whether the wallet has enough quota for `cost` units.
   * Does NOT consume quota.
   */
  check(walletAddress: string, plan: AiPlan, cost: number): McpQuotaResult {
    const limit = MCP_DAILY_QUOTAS[plan];
    const entry = getOrCreate(walletAddress);
    const remaining = Math.max(limit - entry.used, 0);
    const allowed = entry.used + cost <= limit;
    return { allowed, remaining, resetAt: entry.resetAt, limit };
  }

  /**
   * Consume `cost` quota units. Callers must call check() first and only
   * call consume() when check() returned allowed=true.
   */
  consume(walletAddress: string, plan: AiPlan, cost: number): void {
    const limit = MCP_DAILY_QUOTAS[plan];
    const entry = getOrCreate(walletAddress);
    entry.used = Math.min(entry.used + cost, limit);
  }

  /**
   * Return current quota status without consuming.
   */
  getStatus(walletAddress: string, plan: AiPlan): McpQuotaResult {
    return this.check(walletAddress, plan, 0);
  }
}

export const mcpQuotaManager = new McpQuotaManager();

/** TEST-ONLY: clears all quota state for test isolation. */
export function _resetMcpQuota(): void {
  store.clear();
}
