// Shared in-memory rate limiter with pruning (GH-S06 interim — serverless-safe
// per-instance; a durable KV backend arrives in phase 09).
// Server-only module. Never import from client components.

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number; // Unix ms
}

interface BucketEntry {
  count: number;
  resetAt: number; // Unix ms
}

const DEFAULT_WINDOW_MS = 60_000;
const PRUNE_INTERVAL_MS = 60_000;

interface Bucket {
  entries: Map<string, BucketEntry>;
  max: number;
  windowMs: number;
}

const buckets = new Map<string, Bucket>();
let lastPrune = 0;

function prune(): void {
  const now = Date.now();
  if (now - lastPrune < PRUNE_INTERVAL_MS) return;
  lastPrune = now;
  for (const bucket of buckets.values()) {
    for (const [key, entry] of bucket.entries) {
      if (entry.resetAt < now) bucket.entries.delete(key);
    }
  }
}

/**
 * Check (and count) the request for `key` within the named bucket.
 * Buckets are keyed by name so routes don't share counters accidentally.
 */
export function checkRateLimit(
  name: string,
  key: string,
  max: number,
  windowMs: number = DEFAULT_WINDOW_MS,
): RateLimitResult {
  prune();
  let bucket = buckets.get(name);
  if (!bucket) {
    bucket = { entries: new Map(), max, windowMs };
    buckets.set(name, bucket);
  }
  const now = Date.now();
  let entry = bucket.entries.get(key);
  if (!entry || entry.resetAt < now) {
    entry = { count: 1, resetAt: now + windowMs };
    bucket.entries.set(key, entry);
    return { allowed: true, remaining: max - 1, resetAt: entry.resetAt };
  }
  if (entry.count >= max) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }
  entry.count += 1;
  return { allowed: true, remaining: max - entry.count, resetAt: entry.resetAt };
}

/** TEST-ONLY: clears all buckets. */
export function _resetRateLimits(): void {
  buckets.clear();
  lastPrune = 0;
}
