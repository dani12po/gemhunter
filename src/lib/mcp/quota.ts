// MCP per-wallet daily quota manager (P06 Task 7) — now backed by the
// unified DailyQuotaLedger (P01 counter store) instead of a private Map.
// Daily reset: UTC midnight.
//
// Key convention: quota:mcp:{wallet}:{yyyy-mm-dd}
// Server-only module. Never import from client components.

import type { AiPlan } from '../ai/types';
import { MCP_DAILY_QUOTAS } from '../quota-limits';
import { DailyQuotaLedger } from '../quota/dailyLedger';

export { MCP_DAILY_QUOTAS };

const ledger = new DailyQuotaLedger();

function keyBase(walletAddress: string): string {
  return `quota:mcp:${walletAddress}`;
}

export interface McpQuotaResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  limit: number;
}

export class McpQuotaManager {
  /**
   * Pre-flight check: whether the wallet has enough quota for `cost` units.
   * Does NOT consume quota.
   */
  async check(walletAddress: string, plan: AiPlan, cost: number): Promise<McpQuotaResult> {
    const limit = MCP_DAILY_QUOTAS[plan];
    const s = await ledger.check(keyBase(walletAddress), limit, cost);
    return { allowed: s.allowed, remaining: s.remaining, resetAt: s.resetAt, limit };
  }

  /**
   * Consume `cost` quota units. Callers must call check() first and only
   * call consume() when check() returned allowed=true.
   */
  async consume(walletAddress: string, plan: AiPlan, cost: number): Promise<void> {
    await ledger.consume(keyBase(walletAddress), MCP_DAILY_QUOTAS[plan], cost);
  }

  /**
   * Current quota status without consuming.
   */
  async getStatus(walletAddress: string, plan: AiPlan): Promise<McpQuotaResult> {
    return this.check(walletAddress, plan, 0);
  }
}

export const mcpQuotaManager = new McpQuotaManager();

/** TEST-ONLY: clears all quota state for test isolation. */
export function _resetMcpQuota(): void {
  ledger.reset();
}
