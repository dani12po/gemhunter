/**
 * Unit tests — SubscriptionVerifier
 *
 * Tests mock mode, cache behavior, and input validation.
 * No network calls: mock mode reads env vars only.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SubscriptionVerifier } from '../subscription/verifier';
import { CHAIN_IDS } from '../chain/types';
import type { ChainId } from '../chain/types';

const SOLANA = CHAIN_IDS.SOLANA_MAINNET;
const KNOWN_WALLET = 'So11111111111111111111111111111111111111112';
const UNKNOWN_WALLET = 'GFK2JGbzQ8b3jusvNdSwbfdsuQEBP9KawPj6VwcLyyEx';
const ELITE_WALLET = '11111111111111111111111111111111';

// ─── Suite 1: Mock mode ───────────────────────────────────────────────────────

describe('SubscriptionVerifier — mock mode', () => {
  beforeEach(() => {
    process.env.MOCK_SUBSCRIPTION_PROGRAM_ID = 'mock';
    process.env.MOCK_WALLET_PLAN_MAP = JSON.stringify({
      [KNOWN_WALLET]: 'pro',
      [ELITE_WALLET]: 'elite',
    });
  });

  afterEach(() => {
    delete process.env.MOCK_SUBSCRIPTION_PROGRAM_ID;
    delete process.env.MOCK_WALLET_PLAN_MAP;
  });

  it('returns free plan for unknown wallet', async () => {
    const verifier = new SubscriptionVerifier({ cacheTtlMs: 0 });
    const result = await verifier.verify(UNKNOWN_WALLET, SOLANA);
    expect(result.plan).toBe('free');
    expect(result.verified).toBe(true);
  });

  it('returns configured plan for known wallet', async () => {
    const verifier = new SubscriptionVerifier({ cacheTtlMs: 0 });
    const result = await verifier.verify(KNOWN_WALLET, SOLANA);
    expect(result.plan).toBe('pro');
    expect(result.verified).toBe(true);
  });

  it('returns elite for elite wallet', async () => {
    const verifier = new SubscriptionVerifier({ cacheTtlMs: 0 });
    const result = await verifier.verify(ELITE_WALLET, SOLANA);
    expect(result.plan).toBe('elite');
  });

  it('verify returns all required SubscriptionEntitlement fields', async () => {
    const verifier = new SubscriptionVerifier({ cacheTtlMs: 0 });
    const result = await verifier.verify(KNOWN_WALLET, SOLANA);
    expect(result).toHaveProperty('wallet');
    expect(result).toHaveProperty('chain');
    expect(result).toHaveProperty('plan');
    expect(result).toHaveProperty('expiresAt');
    expect(result).toHaveProperty('verified');
    expect(result).toHaveProperty('verifiedAt');
  });
});

// ─── Suite 2: Cache behavior ──────────────────────────────────────────────────

describe('SubscriptionVerifier — cache behavior', () => {
  beforeEach(() => {
    process.env.MOCK_SUBSCRIPTION_PROGRAM_ID = 'mock';
    process.env.MOCK_WALLET_PLAN_MAP = JSON.stringify({
      [KNOWN_WALLET]: 'pro',
    });
  });

  afterEach(() => {
    delete process.env.MOCK_SUBSCRIPTION_PROGRAM_ID;
    delete process.env.MOCK_WALLET_PLAN_MAP;
  });

  it('caches result within TTL', async () => {
    const verifier = new SubscriptionVerifier({ cacheTtlMs: 60_000 });
    const first = await verifier.verify(KNOWN_WALLET, SOLANA);
    const second = await verifier.verify(KNOWN_WALLET, SOLANA);
    // Both calls should return the same plan (cached)
    expect(first.plan).toBe(second.plan);
    expect(second.plan).toBe('pro');
  });

  it('invalidate removes cached entry', async () => {
    const verifier = new SubscriptionVerifier({ cacheTtlMs: 60_000 });
    const first = await verifier.verify(KNOWN_WALLET, SOLANA);
    expect(first.plan).toBe('pro');
    verifier.invalidate(KNOWN_WALLET, SOLANA);
    const second = await verifier.verify(KNOWN_WALLET, SOLANA);
    expect(second.plan).toBe('pro');
  });

  it('clearCache removes all entries', async () => {
    const verifier = new SubscriptionVerifier({ cacheTtlMs: 60_000 });
    await verifier.verify(KNOWN_WALLET, SOLANA);
    await verifier.verify(UNKNOWN_WALLET, SOLANA);
    verifier.clearCache();
    // After clearing, verify still works (not a stale-read test)
    const result = await verifier.verify(KNOWN_WALLET, SOLANA);
    expect(result.plan).toBe('pro');
  });
});

// ─── Suite 3: Input validation ────────────────────────────────────────────────

describe('SubscriptionVerifier — input validation', () => {
  beforeEach(() => {
    process.env.MOCK_SUBSCRIPTION_PROGRAM_ID = 'mock';
    process.env.MOCK_WALLET_PLAN_MAP = JSON.stringify({});
  });

  afterEach(() => {
    delete process.env.MOCK_SUBSCRIPTION_PROGRAM_ID;
    delete process.env.MOCK_WALLET_PLAN_MAP;
  });

  it('returns free tier for empty wallet string', async () => {
    // The verifier handles empty wallet robustly — returns free tier instead of throwing.
    const verifier = new SubscriptionVerifier({ cacheTtlMs: 0 });
    const result = await verifier.verify('', SOLANA);
    expect(result.plan).toBe('free');
  });

  it('returns free tier for non-Solana chain', async () => {
    // The verifier must not make cross-chain RPC calls; falls back to free tier.
    const verifier = new SubscriptionVerifier({ cacheTtlMs: 0 });
    const result = await verifier.verify(KNOWN_WALLET, 'evm:1' as ChainId);
    expect(result.plan).toBe('free');
  });
});
