/**
 * Tests for the durable counter service (src/lib/counters/).
 *
 * Tests cover:
 *   - InMemoryCounterStore: increment, limit enforcement, window expiry, durability flag
 *   - getCounterStore(): selects in-memory when Upstash env not set
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { InMemoryCounterStore } from '../counters/inMemoryStore';

// ─── InMemoryCounterStore ─────────────────────────────────────────────────────

describe('InMemoryCounterStore', () => {
  let store: InMemoryCounterStore;

  beforeEach(() => {
    store = new InMemoryCounterStore();
  });

  it('isDurable() returns false', () => {
    expect(store.isDurable()).toBe(false);
  });

  it('first increment is allowed, used=1, remaining=limit-1', async () => {
    const result = await store.incrementIfBelow('key1', 5, null);
    expect(result.allowed).toBe(true);
    expect(result.used).toBe(1);
    expect(result.remaining).toBe(4);
  });

  it('increments up to limit', async () => {
    for (let i = 0; i < 3; i++) {
      const r = await store.incrementIfBelow('key2', 3, null);
      expect(r.allowed).toBe(true);
    }
    const r = await store.incrementIfBelow('key2', 3, null);
    expect(r.allowed).toBe(false);
    expect(r.remaining).toBe(0);
  });

  it('denied call does not increment used count', async () => {
    // Fill up to limit
    for (let i = 0; i < 3; i++) {
      await store.incrementIfBelow('key3', 3, null);
    }
    const before = await store.get('key3');
    await store.incrementIfBelow('key3', 3, null);
    const after = await store.get('key3');
    expect(after.used).toBe(before.used); // should not increase
  });

  it('different keys are independent', async () => {
    await store.incrementIfBelow('keyA', 2, null);
    await store.incrementIfBelow('keyA', 2, null);
    // keyA is now at limit
    const rA = await store.incrementIfBelow('keyA', 2, null);
    expect(rA.allowed).toBe(false);

    // keyB is unaffected
    const rB = await store.incrementIfBelow('keyB', 2, null);
    expect(rB.allowed).toBe(true);
  });

  it('windowMs=null: counter never expires', async () => {
    await store.incrementIfBelow('persist', 2, null);
    const status = await store.get('persist');
    expect(status.resetAt).toBe(0); // 0 means no expiry
  });

  it('windowMs set: counter resets after window', async () => {
    // Use a very short window (1 ms) and fake time
    const now = Date.now();
    vi.useFakeTimers();
    vi.setSystemTime(now);

    await store.incrementIfBelow('windowed', 2, 10); // 10 ms window
    const r1 = await store.incrementIfBelow('windowed', 2, 10);
    expect(r1.allowed).toBe(true);
    expect(r1.used).toBe(2);

    // Advance past window
    vi.setSystemTime(now + 20);

    const r2 = await store.incrementIfBelow('windowed', 2, 10);
    expect(r2.allowed).toBe(true);
    expect(r2.used).toBe(1); // reset to 1 after expiry

    vi.useRealTimers();
  });

  it('get() returns zeros for unknown key', async () => {
    const status = await store.get('nonexistent');
    expect(status.used).toBe(0);
    expect(status.remaining).toBe(Infinity);
    expect(status.resetAt).toBe(0);
  });

  it('_reset() clears all state', async () => {
    await store.incrementIfBelow('x', 5, null);
    store._reset();
    const status = await store.get('x');
    expect(status.used).toBe(0);
  });
});

// ─── getCounterStore() factory ────────────────────────────────────────────────

describe('getCounterStore()', () => {
  it('returns InMemoryCounterStore when Upstash env is not set', async () => {
    // The module singleton is created at import time; test via isDurable()
    const { getCounterStore } = await import('../counters/index');
    // In test env, UPSTASH_REDIS_REST_URL is not set → in-memory
    const store = getCounterStore();
    expect(store.isDurable()).toBe(false);
  });
});
