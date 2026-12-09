/**
 * Tests for the global quota interface, in-memory ledger, and QuotaService.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryQuotaLedger } from '../quota/inMemoryLedger';
import { QuotaService } from '../quota/quotaService';
import { QUOTA_UNAVAILABLE } from '../quota/types';
import type { QuotaConsumeRequest } from '../quota/types';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeRequest(
  partial: Partial<QuotaConsumeRequest> & Pick<QuotaConsumeRequest, 'requestId'>,
): QuotaConsumeRequest {
  return {
    identityId: 'identity-test-1',
    toolId: 'ai:analyze',
    quotaCost: 1,
    timestamp: Date.now(),
    ...partial,
  };
}

// ─── InMemoryQuotaLedger — basic allow / deny ─────────────────────────────────

describe('InMemoryQuotaLedger - basic allow/deny', () => {
  let ledger: InMemoryQuotaLedger;

  beforeEach(() => {
    ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 5 });
  });

  it('allows a request when remaining > 0', async () => {
    const result = await ledger.consumeQuota(makeRequest({ requestId: 'req-1' }));
    expect(result.allowed).toBe(true);
    expect(result.source).toBe('in_memory');
  });

  it('decrements remaining on each allowed request', async () => {
    ledger._seed('identity-test-1', 3);
    const r1 = await ledger.consumeQuota(makeRequest({ requestId: 'r-a' }));
    const r2 = await ledger.consumeQuota(makeRequest({ requestId: 'r-b' }));
    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(2);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(1);
  });

  it('denies a request when remaining = 0', async () => {
    ledger._seed('identity-test-1', 0);
    const result = await ledger.consumeQuota(makeRequest({ requestId: 'req-denied' }));
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it('denies when quotaCost exceeds remaining', async () => {
    ledger._seed('identity-test-1', 2);
    const result = await ledger.consumeQuota(
      makeRequest({ requestId: 'req-expensive', quotaCost: 5 }),
    );
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(2);
  });

  it('echoes the requestId in the result', async () => {
    const result = await ledger.consumeQuota(makeRequest({ requestId: 'echo-me' }));
    expect(result.requestId).toBe('echo-me');
  });

  it('returns source: in_memory', async () => {
    const result = await ledger.consumeQuota(makeRequest({ requestId: 'src-check' }));
    expect(result.source).toBe('in_memory');
  });
});

// ─── InMemoryQuotaLedger — replay protection ─────────────────────────────────

describe('InMemoryQuotaLedger - replay protection', () => {
  let ledger: InMemoryQuotaLedger;

  beforeEach(() => {
    ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 10 });
  });

  it('denies the second submission of the same requestId', async () => {
    const req = makeRequest({ requestId: 'replay-me' });
    const first = await ledger.consumeQuota(req);
    const second = await ledger.consumeQuota(req);

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(false);
  });

  it('allows a different requestId for the same identity', async () => {
    ledger._seed('identity-test-1', 5);
    const r1 = await ledger.consumeQuota(makeRequest({ requestId: 'unique-1' }));
    const r2 = await ledger.consumeQuota(makeRequest({ requestId: 'unique-2' }));

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
  });

  it('records a denied requestId so it cannot be replayed in the same state', async () => {
    ledger._seed('identity-test-1', 1);

    // First attempt: allowed (1 quota)
    const first = await ledger.consumeQuota(makeRequest({ requestId: 'denied-replay' }));
    expect(first.allowed).toBe(true);

    // Second attempt with same requestId: denied (replay protection)
    const second = await ledger.consumeQuota(makeRequest({ requestId: 'denied-replay' }));
    expect(second.allowed).toBe(false);

    // Third attempt with same requestId: still denied (quota also exhausted)
    const third = await ledger.consumeQuota(makeRequest({ requestId: 'denied-replay' }));
    expect(third.allowed).toBe(false);
  });
});

// ─── InMemoryQuotaLedger — quota reset at UTC midnight ───────────────────────

describe('InMemoryQuotaLedger - quota reset', () => {
  it('resets the counter after resetAt timestamp passes', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 2 });
    const identityId = 'reset-identity';

    // Exhaust quota
    ledger._seed(identityId, 0, Date.now() - 1); // resetAt is in the past

    const future = Date.now() + 1_000; // next day semantics: timestamp > resetAt
    const result = await ledger.consumeQuota({
      identityId,
      toolId: 'ai:test',
      requestId: 'after-reset',
      quotaCost: 1,
      timestamp: future,
    });

    // After reset, quota is restored and the new request should be allowed
    expect(result.allowed).toBe(true);
  });
});

// ─── InMemoryQuotaLedger — getQuotaStatus ────────────────────────────────────

describe('InMemoryQuotaLedger - getQuotaStatus', () => {
  it('returns remaining and resetAt without consuming quota', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 7 });
    ledger._seed('status-identity', 4);

    const status = await ledger.getQuotaStatus('status-identity');
    expect(status.remaining).toBe(4);
    expect(status.source).toBe('in_memory');
    expect(typeof status.resetAt).toBe('number');
    expect(status.resetAt).toBeGreaterThan(0);
  });

  it('returns default quota for a new identity', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 3 });
    const status = await ledger.getQuotaStatus('brand-new-identity');
    expect(status.remaining).toBe(3);
  });
});

// ─── InMemoryQuotaLedger — concurrency: 20 parallel calls with remaining = 1 ─

describe('InMemoryQuotaLedger - concurrency', () => {
  it('allows exactly 1 request out of 20 parallel calls when remaining = 1', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 20 });
    const identityId = 'concurrent-identity';
    ledger._seed(identityId, 1);

    const requests = Array.from({ length: 20 }, (_, i) =>
      ledger.consumeQuota({
        identityId,
        toolId: 'ai:test',
        requestId: `concurrent-${i}`,
        quotaCost: 1,
        timestamp: Date.now(),
      }),
    );

    const results = await Promise.all(requests);
    const allowed = results.filter((r) => r.allowed);

    // Because JS is single-threaded, the in-memory implementation is naturally
    // serialized via the microtask queue. Exactly 1 should be allowed.
    expect(allowed.length).toBe(1);
  });
});

// ─── QUOTA_UNAVAILABLE sentinel ───────────────────────────────────────────────

describe('QUOTA_UNAVAILABLE', () => {
  it('has allowed = false', () => {
    expect(QUOTA_UNAVAILABLE.allowed).toBe(false);
  });

  it('has source = unknown', () => {
    expect(QUOTA_UNAVAILABLE.source).toBe('unknown');
  });

  it('has remaining = 0', () => {
    expect(QUOTA_UNAVAILABLE.remaining).toBe(0);
  });

  it('is frozen (immutable)', () => {
    expect(Object.isFrozen(QUOTA_UNAVAILABLE)).toBe(true);
  });
});

// ─── QuotaService — fail-closed for paid plans ───────────────────────────────

describe('QuotaService - fail-closed', () => {
  it('returns QUOTA_UNAVAILABLE (allowed=false) when ledger is unavailable and plan != free', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 100 });
    const service = QuotaService.create(ledger);
    service._markUnavailable();

    const result = await service.consumeQuota(
      makeRequest({ requestId: 'paid-fail-closed' }),
      'intro', // paid plan
    );

    expect(result.allowed).toBe(false);
    expect(result.source).toBe('unknown');
  });

  it('returns QUOTA_UNAVAILABLE for pro plan when ledger is unavailable', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 100 });
    const service = QuotaService.create(ledger);
    service._markUnavailable();

    const result = await service.consumeQuota(makeRequest({ requestId: 'pro-fail-closed' }), 'pro');

    expect(result.allowed).toBe(false);
  });

  it('returns QUOTA_UNAVAILABLE for premium plan when ledger is unavailable', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 100 });
    const service = QuotaService.create(ledger);
    service._markUnavailable();

    const result = await service.consumeQuota(
      makeRequest({ requestId: 'premium-fail-closed' }),
      'premium',
    );

    expect(result.allowed).toBe(false);
  });

  it('also fails closed for free plan when ledger is unavailable', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 100 });
    const service = QuotaService.create(ledger);
    service._markUnavailable();

    const result = await service.consumeQuota(
      makeRequest({ requestId: 'free-fail-closed' }),
      'free',
    );

    expect(result.allowed).toBe(false);
    expect(result.source).toBe('unknown');
  });
});

// ─── QuotaService — normal operation ─────────────────────────────────────────

describe('QuotaService - normal operation', () => {
  it('delegates to the ledger when available', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 10 });
    const service = QuotaService.create(ledger);

    const result = await service.consumeQuota(makeRequest({ requestId: 'normal-op' }), 'free');

    expect(result.allowed).toBe(true);
    expect(result.source).toBe('in_memory');
  });

  it('getQuotaStatus returns status from ledger', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 5 });
    ledger._seed('status-test', 3);
    const service = QuotaService.create(ledger);

    const status = await service.getQuotaStatus('status-test');
    expect(status.remaining).toBe(3);
    expect(status.source).toBe('in_memory');
  });

  it('getQuotaStatus returns unknown source when ledger is unavailable', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 5 });
    const service = QuotaService.create(ledger);
    service._markUnavailable();

    const status = await service.getQuotaStatus('any-id');
    expect(status.source).toBe('unknown');
    expect(status.remaining).toBe(0);
  });
});

// ─── QuotaService — legacy plan names (backward compat) ──────────────────────

describe('QuotaService - legacy plan names', () => {
  it('accepts legacy "starter" plan name', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 10 });
    const service = QuotaService.create(ledger);
    service._markUnavailable();

    const result = await service.consumeQuota(makeRequest({ requestId: 'legacy-starter' }), 'starter');
    expect(result.allowed).toBe(false); // fail-closed
  });

  it('accepts legacy "elite" plan name', async () => {
    const ledger = new InMemoryQuotaLedger({ defaultDailyQuota: 10 });
    const service = QuotaService.create(ledger);
    service._markUnavailable();

    const result = await service.consumeQuota(makeRequest({ requestId: 'legacy-elite' }), 'elite');
    expect(result.allowed).toBe(false); // fail-closed
  });
});
