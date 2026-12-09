/**
 * Global quota interface types for GEM HUNTER.
 *
 * Design principles:
 * - One canonical quota ledger; all callers (Web, API, MCP, AI) use the same
 *   `consumeQuota` interface.
 * - All wallets linked to the same GEM HUNTER identity share the same quota.
 * - Requests carry a unique `requestId` for idempotency and replay protection.
 * - Fail-closed: if the canonical ledger is unavailable, paid features are
 *   denied rather than granted (never silently fall back for paid plans).
 *
 * Safe to import from both server and client code (plain types, no runtime deps).
 */

// ─── Request / Result shapes ──────────────────────────────────────────────────

/**
 * Input to a single quota consumption attempt.
 */
export interface QuotaConsumeRequest {
  /** GEM HUNTER identity UUID (not a wallet address). */
  identityId: string;
  /** Tool or feature ID being consumed, e.g. 'ai:analyze', 'mcp:scan'. */
  toolId: string;
  /**
   * Caller-generated unique ID for this request.
   * Used for idempotency and replay protection.
   * Must be stable across retries of the same logical request.
   */
  requestId: string;
  /**
   * How many quota units this request costs.
   * Most requests cost 1; batch operations may cost more.
   */
  quotaCost: number;
  /** Unix ms timestamp when the request was initiated by the caller. */
  timestamp: number;
}

/**
 * Result of a quota consumption attempt.
 */
export interface QuotaConsumeResult {
  /** True if the quota was successfully consumed; false if denied. */
  allowed: boolean;
  /** Remaining quota units after this consumption (0 if denied). */
  remaining: number;
  /** Unix ms timestamp when the quota counter will reset (UTC midnight). */
  resetAt: number;
  /** Echo of the requestId from the input, for correlation. */
  requestId: string;
  /**
   * Where the quota was verified.
   * - 'onchain': verified against the canonical on-chain ledger (future).
   * - 'in_memory': verified in-memory (temporary, non-production).
   * - 'unknown': ledger unavailable; result is QUOTA_UNAVAILABLE.
   */
  source: 'onchain' | 'in_memory' | 'unknown';
}

// ─── Ledger interface ─────────────────────────────────────────────────────────

/**
 * The canonical quota ledger interface.
 *
 * Both the temporary in-memory implementation and the future on-chain
 * implementation satisfy this contract. The QuotaService wraps a QuotaLedger
 * and adds fail-closed logic for paid plans.
 */
export interface QuotaLedger {
  /**
   * Atomically consume quota for the given request.
   * Implementations must be safe against concurrent calls for the same identity.
   */
  consumeQuota(req: QuotaConsumeRequest): Promise<QuotaConsumeResult>;

  /**
   * Query remaining quota without consuming any.
   */
  getQuotaStatus(identityId: string): Promise<{
    remaining: number;
    resetAt: number;
    source: string;
  }>;
}

// ─── Fail-closed sentinel ─────────────────────────────────────────────────────

/**
 * Returned by QuotaService when the canonical ledger is unavailable and the
 * requested plan is not 'free'. Paid features must fail closed.
 *
 * Callers receiving this result must deny the request and surface an
 * appropriate error to the user.
 */
export const QUOTA_UNAVAILABLE: Readonly<QuotaConsumeResult> = Object.freeze({
  allowed: false,
  remaining: 0,
  resetAt: 0,
  requestId: '',
  source: 'unknown' as const,
});
