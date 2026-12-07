import type { ChainId, SubscriptionEntitlement, SubscriptionPlan } from '../chain/types';

/**
 * SubscriptionVerifier — on-chain subscription verification, no database.
 *
 * Verification reads the on-chain subscription registry contract/program.
 * Result is cached in memory with a short TTL to avoid hammering the RPC
 * on every request. Browser localStorage is NOT used as proof of subscription.
 *
 * Phase 02: stub only. Full implementation in Phase 06 (ONCHAIN_SUBSCRIPTIONS).
 */
export class SubscriptionVerifier {
  /** In-memory cache: wallet -> { entitlement, cachedAt } */
  private cache = new Map<string, { entitlement: SubscriptionEntitlement; cachedAt: number }>();

  /** Cache TTL in ms. 60 seconds — entitlement data should be fresh. */
  private readonly cacheTtlMs: number;

  constructor(cacheTtlMs = 60_000) {
    this.cacheTtlMs = cacheTtlMs;
  }

  /**
   * Verify a wallet's subscription entitlement on-chain.
   * Returns the entitlement (plan='free' if no subscription found).
   *
   * @param wallet - The wallet public key / address string.
   * @param chain  - Which chain to check (subscription contract is chain-specific).
   */
  async verify(wallet: string, chain: ChainId): Promise<SubscriptionEntitlement> {
    const cacheKey = `${chain}:${wallet}`;
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < this.cacheTtlMs) {
      return cached.entitlement;
    }

    // TODO Phase 06: read subscription registry program/contract on `chain`
    // For now return free tier
    const entitlement: SubscriptionEntitlement = {
      wallet,
      chain,
      plan:       'free' as SubscriptionPlan,
      expiresAt:  0,
      verified:   false,
      verifiedAt: Date.now(),
    };

    this.cache.set(cacheKey, { entitlement, cachedAt: Date.now() });
    return entitlement;
  }

  /** Invalidate the cache for a specific wallet (e.g. after a subscription purchase). */
  invalidate(wallet: string, chain: ChainId): void {
    this.cache.delete(`${chain}:${wallet}`);
  }

  /** Clear the entire cache. */
  clearCache(): void {
    this.cache.clear();
  }
}

/** Singleton verifier instance. */
export const subscriptionVerifier = new SubscriptionVerifier();
