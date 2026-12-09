/**
 * InMemoryQuotaLedger — temporary in-process quota implementation.
 *
 * TEMPORARY: This implementation stores quota counters and replay-protection
 * state in process memory. It is NOT suitable for production because:
 *   1. Counters are not shared across Vercel serverless instances.
 *   2. All state is lost on process restart.
 *   3. It does not provide the global, canonical quota required by ADR-010.
 *
 * Replace this with the canonical on-chain ledger once the owner selects a
 * chain (ADR-010) and the subscription contract is deployed and audited.
 *
 * Server-only module. Never import from client components or browser bundles.
 */

import type { QuotaConsumeRequest, QuotaConsumeResult, QuotaLedger } from './types';

/** Default quota per identity per day (overridden by plan limits in QuotaService). */
const DEFAULT_DAILY_QUOTA = 10;

/** How long (ms) to retain requestId records for replay protection (24 hours). */
const REPLAY_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Returns the UTC midnight (start of next day) in Unix ms from a given timestamp. */
function utcMidnight(fromMs: number): number {
  const d = new Date(fromMs);
  d.setUTCHours(24, 0, 0, 0);
  return d.getTime();
}

/** Per-identity quota state stored in memory. */
interface IdentityQuotaState {
  /** Remaining quota units for the current day. */
  remaining: number;
  /** Unix ms when this counter resets. */
  resetAt: number;
  /**
   * Map from requestId → expiry ms.
   * Used for replay protection: a request with a requestId already in this map
   * is rejected (or returns the same result if idempotent).
   *
   * TEMPORARY: entries accumulate indefinitely per identity; a real
   * implementation would use a TTL store. Here we prune on each consume call.
   */
  seenRequestIds: Map<string, number>;
}

/**
 * TEMPORARY in-memory quota ledger.
 *
 * This satisfies the QuotaLedger interface so the rest of the codebase can
 * be built against the real contract without depending on the production
 * on-chain implementation.
 *
 * Usage: instantiated as a singleton via `inMemoryLedger` export, or
 * constructed directly in tests.
 */
export class InMemoryQuotaLedger implements QuotaLedger {
  /**
   * Per-identity quota state.
   * Key: identityId
   *
   * TEMPORARY: This Map is shared within a single process only.
   */
  private readonly _state: Map<string, IdentityQuotaState> = new Map();

  /**
   * Maximum daily quota per identity.
   * In production this should come from the canonical plan entitlement;
   * here it defaults to DEFAULT_DAILY_QUOTA.
   */
  private readonly _defaultDailyQuota: number;

  constructor(opts: { defaultDailyQuota?: number } = {}) {
    this._defaultDailyQuota = opts.defaultDailyQuota ?? DEFAULT_DAILY_QUOTA;
  }

  async consumeQuota(req: QuotaConsumeRequest): Promise<QuotaConsumeResult> {
    const { identityId, requestId, quotaCost, timestamp } = req;
    const state = this._getOrCreateState(identityId, timestamp);

    // Prune expired replay records before checking
    this._pruneReplayRecords(state, timestamp);

    // Replay protection: reject duplicate requestId
    if (state.seenRequestIds.has(requestId)) {
      return {
        allowed: false,
        remaining: state.remaining,
        resetAt: state.resetAt,
        requestId,
        source: 'in_memory',
      };
    }

    // Check reset: if the current timestamp is past resetAt, reset the counter
    if (timestamp >= state.resetAt) {
      state.remaining = this._defaultDailyQuota;
      state.resetAt = utcMidnight(timestamp);
    }

    // Check quota
    if (state.remaining < quotaCost) {
      // Record the requestId even on denial to prevent replay probing
      state.seenRequestIds.set(requestId, timestamp + REPLAY_WINDOW_MS);
      return {
        allowed: false,
        remaining: state.remaining,
        resetAt: state.resetAt,
        requestId,
        source: 'in_memory',
      };
    }

    // Consume
    state.remaining -= quotaCost;
    state.seenRequestIds.set(requestId, timestamp + REPLAY_WINDOW_MS);

    return {
      allowed: true,
      remaining: state.remaining,
      resetAt: state.resetAt,
      requestId,
      source: 'in_memory',
    };
  }

  async getQuotaStatus(
    identityId: string,
  ): Promise<{ remaining: number; resetAt: number; source: string }> {
    const now = Date.now();
    const state = this._getOrCreateState(identityId, now);

    // Apply reset if needed without consuming
    if (now >= state.resetAt) {
      state.remaining = this._defaultDailyQuota;
      state.resetAt = utcMidnight(now);
    }

    return {
      remaining: state.remaining,
      resetAt: state.resetAt,
      source: 'in_memory',
    };
  }

  /** Exposed for testing — reset all state. */
  _reset(): void {
    this._state.clear();
  }

  /** Exposed for testing — seed state for a specific identity. */
  _seed(identityId: string, remaining: number, resetAt?: number): void {
    const now = Date.now();
    this._state.set(identityId, {
      remaining,
      resetAt: resetAt ?? utcMidnight(now),
      seenRequestIds: new Map(),
    });
  }

  private _getOrCreateState(identityId: string, now: number): IdentityQuotaState {
    let state = this._state.get(identityId);
    if (!state) {
      state = {
        remaining: this._defaultDailyQuota,
        resetAt: utcMidnight(now),
        seenRequestIds: new Map(),
      };
      this._state.set(identityId, state);
    }
    return state;
  }

  private _pruneReplayRecords(state: IdentityQuotaState, now: number): void {
    for (const [id, expiresAt] of state.seenRequestIds) {
      if (now > expiresAt) {
        state.seenRequestIds.delete(id);
      }
    }
  }
}

/**
 * TEMPORARY singleton in-memory ledger.
 * Replace by injecting the canonical on-chain ledger into QuotaService
 * once ADR-010 is resolved.
 */
export const inMemoryLedger = new InMemoryQuotaLedger();
