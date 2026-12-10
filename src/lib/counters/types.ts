/**
 * src/lib/counters/types.ts
 *
 * Interface contract for the durable counter service.
 *
 * Both CounterStore implementations (in-memory and Upstash) satisfy this
 * contract. Callers use `getCounterStore()` from `index.ts` to get the
 * appropriate implementation based on runtime environment.
 *
 * Server-only. Never import from client components.
 */

/**
 * Result of a single counter increment attempt.
 */
export interface IncrementResult {
  /** True if the increment was allowed (counter was below the limit). */
  allowed: boolean;
  /** Current value after this call (even if denied, reflects current state). */
  used: number;
  /** How many increments remain before the limit is hit. 0 if denied. */
  remaining: number;
}

/**
 * Result of a counter read (without incrementing).
 */
export interface CounterStatus {
  /** Current counter value. */
  used: number;
  /** How many increments remain. */
  remaining: number;
  /** Unix ms when the counter resets. 0 means no window (counter never expires). */
  resetAt: number;
}

/**
 * The core counter store interface.
 *
 * Implementations:
 *   - InMemoryCounterStore  — in-process, isDurable() = false
 *   - UpstashCounterStore   — Redis-backed, isDurable() = true
 *
 * Key design:
 *   - `incrementIfBelow` is atomic in both implementations.
 *   - `windowMs = null` means the counter never expires (lifetime counter).
 *   - `isDurable()` lets callers (and UI) know whether counters survive restart.
 */
export interface CounterStore {
  /**
   * Atomically increment the counter for `key` by 1 IF the current value is
   * below `limit`. Returns the result of the attempt.
   *
   * @param key      Arbitrary string key (e.g. 'visitor:abc123:ai:analyze')
   * @param limit    Maximum number of increments allowed in the window
   * @param windowMs Window duration in ms, or null for a persistent counter
   */
  incrementIfBelow(
    key: string,
    limit: number,
    windowMs: number | null,
  ): Promise<IncrementResult>;

  /**
   * Read the current counter value without incrementing it.
   */
  get(key: string): Promise<CounterStatus>;

  /**
   * Whether this store survives process restart.
   * - false → in-memory (dev/fallback); counters reset on cold start
   * - true  → durable backend (Upstash Redis)
   */
  isDurable(): boolean;
}
