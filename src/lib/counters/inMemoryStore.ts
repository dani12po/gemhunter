/**
 * src/lib/counters/inMemoryStore.ts
 *
 * In-memory CounterStore implementation.
 *
 * NOT durable — all counters reset on process restart or cold start.
 * Used as the dev fallback when UPSTASH_REDIS_REST_URL is not set.
 *
 * Thread-safety: JavaScript is single-threaded; operations within a single
 * microtask checkpoint are atomic. The async interface is kept for parity
 * with UpstashCounterStore.
 *
 * Memory management: expired entries are pruned lazily on every access to
 * the same key, and a full sweep runs every PRUNE_EVERY_N calls.
 *
 * Server-only. Never import from client components.
 */

import type { CounterStore, CounterStatus, IncrementResult } from './types';

const PRUNE_EVERY_N = 200;

interface Entry {
  value: number;
  limit: number;
  windowMs: number | null;
  expiresAt: number | null; // null = never expires
}

export class InMemoryCounterStore implements CounterStore {
  private readonly _map = new Map<string, Entry>();
  private _callCount = 0;

  isDurable(): boolean {
    return false;
  }

  async incrementIfBelow(
    key: string,
    limit: number,
    windowMs: number | null,
  ): Promise<IncrementResult> {
    this._maybePrune();

    const now = Date.now();
    let entry = this._map.get(key);

    // Reset if expired
    if (entry && entry.expiresAt !== null && now >= entry.expiresAt) {
      entry = undefined;
    }

    if (!entry) {
      // First increment in window
      const expiresAt = windowMs !== null ? now + windowMs : null;
      this._map.set(key, { value: 1, limit, windowMs, expiresAt });
      return { allowed: true, used: 1, remaining: limit - 1 };
    }

    if (entry.value >= limit) {
      return { allowed: false, used: entry.value, remaining: 0 };
    }

    entry.value += 1;
    return { allowed: true, used: entry.value, remaining: limit - entry.value };
  }

  async get(key: string): Promise<CounterStatus> {
    const now = Date.now();
    const entry = this._map.get(key);

    if (!entry || (entry.expiresAt !== null && now >= entry.expiresAt)) {
      return { used: 0, remaining: Infinity, resetAt: 0 };
    }

    return {
      used: entry.value,
      remaining: Math.max(0, entry.limit - entry.value),
      resetAt: entry.expiresAt ?? 0,
    };
  }

  /** Test helper — reset all state. */
  _reset(): void {
    this._map.clear();
    this._callCount = 0;
  }

  private _maybePrune(): void {
    this._callCount++;
    if (this._callCount < PRUNE_EVERY_N) return;
    this._callCount = 0;
    const now = Date.now();
    for (const [k, entry] of this._map) {
      if (entry.expiresAt !== null && now >= entry.expiresAt) {
        this._map.delete(k);
      }
    }
  }
}
