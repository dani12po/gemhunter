/**
 * src/lib/counters/index.ts
 *
 * Factory: returns the right CounterStore implementation based on runtime env.
 *
 * Selection logic:
 *   - If UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are both set:
 *       → UpstashCounterStore (durable, shared across instances)
 *   - Otherwise:
 *       → InMemoryCounterStore (non-durable, per-instance fallback)
 *       → Logs a warning in production so the operator knows counters are not shared.
 *
 * The singleton is created once at module-init time.
 * To replace the store in tests, import the class directly and instantiate it.
 *
 * Server-only. Never import from client components.
 */

import { InMemoryCounterStore } from './inMemoryStore';
import { UpstashCounterStore } from './upstashStore';
import type { CounterStore } from './types';

export type { CounterStore, IncrementResult, CounterStatus } from './types';

function createCounterStore(): CounterStore {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (url && token) {
    return new UpstashCounterStore(url, token);
  }

  if (process.env.NODE_ENV === 'production') {
    // Single log per process — counters will reset on cold start
    console.warn(
      '[counters] UPSTASH_REDIS_REST_URL not set — using non-durable in-memory counters. ' +
        'Trial and quota counters will reset on cold start.',
    );
  }

  return new InMemoryCounterStore();
}

/** Singleton counter store. Durable when Upstash is configured, in-memory otherwise. */
export const counterStore: CounterStore = createCounterStore();

/**
 * Create a NEW counter store instance (same env-based selection).
 * Used by the daily-quota ledgers (P06 Task 7) so their test resets never
 * clear the shared trial counters, while production still gets the
 * durable Upstash backend.
 */
export function createCounterStoreInstance(): CounterStore {
  return createCounterStore();
}

/**
 * Returns the active counter store.
 * Prefer using the `counterStore` singleton directly; use this function when
 * you need to check durability or swap stores in tests.
 */
export function getCounterStore(): CounterStore {
  return counterStore;
}
