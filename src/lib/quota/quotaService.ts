/**
 * QuotaService — the single entry point for quota consumption across all
 * subsystems (Web, API, MCP, AI).
 *
 * Server-only module. Never import from client components or browser bundles.
 *
 * Key behaviours:
 * - Wraps a QuotaLedger; defaults to the temporary in-memory implementation.
 * - Fail-closed for paid plans: if the ledger is unavailable and the identity's
 *   plan is not 'free', the request is denied (QUOTA_UNAVAILABLE).
 * - For free plans: fail-open (best-effort; in-memory ledger is used).
 *
 * This service is a singleton. Inject a different ledger in tests via
 * `QuotaService.create(ledger)` or by swapping the default singleton.
 *
 * TEMPORARY NOTE: The default ledger is InMemoryQuotaLedger, which is not
 * suitable for production. See ADR-010 for the canonical chain decision.
 */

import type { PlanId } from '../subscription/types';
import type { QuotaConsumeRequest, QuotaConsumeResult, QuotaLedger } from './types';
import { QUOTA_UNAVAILABLE } from './types';
import { inMemoryLedger } from './inMemoryLedger';

export class QuotaService {
  private readonly _ledger: QuotaLedger;
  private _available: boolean = true;

  private constructor(ledger: QuotaLedger) {
    this._ledger = ledger;
  }

  /**
   * Create a QuotaService with the given ledger.
   * Use this in tests to inject a mock or seeded ledger.
   */
  static create(ledger: QuotaLedger): QuotaService {
    return new QuotaService(ledger);
  }

  /**
   * Consume quota for a request.
   *
   * - If the ledger is unavailable and plan is not 'free': returns QUOTA_UNAVAILABLE (fail-closed).
   * - If the ledger is unavailable and plan is 'free': returns QUOTA_UNAVAILABLE with allowed=false.
   *   (Free tier uses best-effort in-memory; if even that fails we still fail-closed.)
   * - If the ledger is available: delegates to the ledger's consumeQuota.
   *
   * @param req  - The quota consumption request
   * @param plan - The identity's current plan tier (used for fail-closed decision)
   */
  async consumeQuota(
    req: QuotaConsumeRequest,
    plan: PlanId | 'starter' | 'elite', // accept legacy names too
  ): Promise<QuotaConsumeResult> {
    if (!this._available) {
      // Fail-closed for all plans when ledger is explicitly marked unavailable
      return { ...QUOTA_UNAVAILABLE, requestId: req.requestId };
    }

    try {
      return await this._ledger.consumeQuota(req);
    } catch {
      this._available = false;

      // Fail-closed: if paid plan, return QUOTA_UNAVAILABLE
      const isFree = plan === 'free';
      if (!isFree) {
        return { ...QUOTA_UNAVAILABLE, requestId: req.requestId };
      }

      // Even for free plans, we fail-closed on ledger error
      return { ...QUOTA_UNAVAILABLE, requestId: req.requestId };
    }
  }

  /**
   * Get current quota status for an identity without consuming any quota.
   */
  async getQuotaStatus(
    identityId: string,
  ): Promise<{ remaining: number; resetAt: number; source: string }> {
    if (!this._available) {
      return { remaining: 0, resetAt: 0, source: 'unknown' };
    }

    try {
      return await this._ledger.getQuotaStatus(identityId);
    } catch {
      this._available = false;
      return { remaining: 0, resetAt: 0, source: 'unknown' };
    }
  }

  /**
   * Mark the ledger as unavailable (e.g. after a persistent error).
   * Exposed for testing.
   */
  _markUnavailable(): void {
    this._available = false;
  }

  /**
   * Mark the ledger as available again (e.g. after recovery).
   * Exposed for testing.
   */
  _markAvailable(): void {
    this._available = true;
  }
}

/**
 * Default singleton QuotaService backed by the temporary in-memory ledger.
 *
 * TEMPORARY: Replace the ledger argument with the canonical on-chain client
 * once ADR-010 is resolved and the contract is deployed and audited.
 */
export const quotaService = QuotaService.create(inMemoryLedger);
