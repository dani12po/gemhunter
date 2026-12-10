/**
 * src/lib/counters/upstashStore.ts
 *
 * Upstash Redis CounterStore implementation.
 *
 * DURABLE — counters survive process restart and are shared across all
 * serverless instances.
 *
 * Atomic operations:
 *   - `incrementIfBelow` uses a Lua EVAL script that reads, compares, and
 *     increments in a single atomic operation. No read-then-write race.
 *   - The script also handles window expiry via Redis TTL (PEXPIRE).
 *
 * This module is only imported when UPSTASH_REDIS_REST_URL is set.
 * It requires @upstash/redis (already a project dependency).
 *
 * Server-only. Never import from client components.
 */

import type { CounterStore, CounterStatus, IncrementResult } from './types';

// ─── Lua script (atomic INCR-if-below) ───────────────────────────────────────
//
// KEYS[1] = counter key
// ARGV[1] = limit (number)
// ARGV[2] = windowMs (number, 0 = no expiry)
//
// Returns a two-element array: [new_value, was_allowed]
//   was_allowed: 1 = incremented, 0 = limit exceeded (not incremented)
const INCREMENT_IF_BELOW_SCRIPT = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local windowMs = tonumber(ARGV[2])

local current = tonumber(redis.call('GET', key) or '0')

if current >= limit then
  return {current, 0}
end

local newVal = redis.call('INCR', key)

if windowMs > 0 then
  local ttlMs = redis.call('PTTL', key)
  if ttlMs < 0 then
    redis.call('PEXPIRE', key, windowMs)
  end
end

return {newVal, 1}
`.trim();

export class UpstashCounterStore implements CounterStore {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private readonly _redis: any;

  constructor(url: string, token: string) {
    // Dynamic require defers the module load; allows importing this file at
    // module-init time even in test environments where Upstash is unavailable.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Redis } = require('@upstash/redis') as {
      Redis: new (cfg: { url: string; token: string }) => unknown;
    };
    this._redis = new Redis({ url, token });
  }

  isDurable(): boolean {
    return true;
  }

  async incrementIfBelow(
    key: string,
    limit: number,
    windowMs: number | null,
  ): Promise<IncrementResult> {
    const windowArg = windowMs ?? 0;

    // Redis EVAL returns unknown — shape asserted at runtime
    const result = await this._redis.eval(
      INCREMENT_IF_BELOW_SCRIPT,
      [key],
      [String(limit), String(windowArg)],
    ) as [number, number];

    const [newVal, wasAllowed] = result;
    const used = newVal;
    const allowed = wasAllowed === 1;

    return {
      allowed,
      used: allowed ? used : used, // current value regardless of allow/deny
      remaining: allowed ? Math.max(0, limit - used) : 0,
    };
  }

  async get(key: string): Promise<CounterStatus> {
    const [rawVal, rawTtl] = await Promise.all([
      this._redis.get(key) as Promise<string | null>,
      this._redis.pttl(key) as Promise<number>,
    ]);

    const used = rawVal !== null ? parseInt(rawVal, 10) : 0;
    const ttlMs = rawTtl; // -1 = no expiry, -2 = key doesn't exist
    const resetAt = ttlMs > 0 ? Date.now() + ttlMs : 0;

    // We don't store the limit in Redis, so remaining is unknown here.
    // Callers who need remaining should use incrementIfBelow.
    return { used, remaining: Infinity, resetAt };
  }
}
