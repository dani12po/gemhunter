/**
 * src/lib/security/rateLimit.ts
 *
 * Unified rate-limiter module (GH-S06).
 *
 * Backend selection (at module init time):
 *   - Upstash Redis (sliding window) if UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are set.
 *   - In-memory Map fallback otherwise. A single warning is logged in production.
 *
 * getClientIp(req):
 *   - TRUST_PROXY=vercel  → reads x-vercel-forwarded-for (first element, Vercel adds it safely)
 *                           or x-real-ip as fallback.
 *   - Otherwise           → reads the LAST N entries of x-forwarded-for where
 *                           N = TRUSTED_PROXY_HOPS (default 0).
 *                           TRUSTED_PROXY_HOPS=0 means: trust nothing, return 'unknown'
 *                           unless x-real-ip is explicitly available from the socket layer.
 *   The deliberate choice of the LAST (rightmost) hop avoids IP spoofing: an attacker
 *   can prepend fake IPs to X-Forwarded-For, but cannot forge the entry added by the
 *   outermost trusted proxy. Only set TRUSTED_PROXY_HOPS>0 when you control the proxy chain.
 *
 * Server-only module. Never import from client components.
 */

import { log } from '../log';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number; // Unix ms
}

// ─── In-memory backend ───────────────────────────────────────────────────────

const MAX_MAP_SIZE = 10_000;
const PRUNE_EVERY_N = 500;

interface BucketEntry {
  count: number;
  resetAt: number;
}

interface Bucket {
  entries: Map<string, BucketEntry>;
  /** Insertion-order key list for LRU eviction. */
  order: string[];
  max: number;
  windowMs: number;
}

const buckets = new Map<string, Bucket>();
let callsSincePrune = 0;
let warnedAboutMemory = false;

function pruneAll(): void {
  const now = Date.now();
  for (const bucket of buckets.values()) {
    for (const [key, entry] of bucket.entries) {
      if (entry.resetAt < now) {
        bucket.entries.delete(key);
        const idx = bucket.order.indexOf(key);
        if (idx !== -1) bucket.order.splice(idx, 1);
      }
    }
  }
}

function memoryLimit(
  name: string,
  key: string,
  max: number,
  windowMs: number,
): RateLimitResult {
  callsSincePrune++;
  if (callsSincePrune >= PRUNE_EVERY_N) {
    pruneAll();
    callsSincePrune = 0;
  }

  let bucket = buckets.get(name);
  if (!bucket) {
    bucket = { entries: new Map(), order: [], max, windowMs };
    buckets.set(name, bucket);
  }

  const now = Date.now();
  let entry = bucket.entries.get(key);

  if (!entry || entry.resetAt < now) {
    // LRU eviction if map is too large
    if (bucket.entries.size >= MAX_MAP_SIZE) {
      const evict = bucket.order.shift();
      if (evict) bucket.entries.delete(evict);
    }
    entry = { count: 1, resetAt: now + windowMs };
    bucket.entries.set(key, entry);
    bucket.order.push(key);
    return { allowed: true, remaining: max - 1, resetAt: entry.resetAt };
  }

  if (entry.count >= max) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }

  entry.count += 1;
  return { allowed: true, remaining: max - entry.count, resetAt: entry.resetAt };
}

// ─── Upstash backend ─────────────────────────────────────────────────────────

type UpstashLimiter = {
  limit: (identifier: string) => Promise<{ success: boolean; remaining: number; reset: number }>;
};

// Cache one Ratelimit instance per bucket name + config key
const upstashLimiters = new Map<string, UpstashLimiter>();

function getUpstashLimiter(name: string, max: number, windowMs: number): UpstashLimiter | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  const cacheKey = `${name}:${max}:${windowMs}`;
  const cached = upstashLimiters.get(cacheKey);
  if (cached) return cached;

  try {
    // Dynamic require so the module can be imported at the top level on
    // builds that do not have Upstash credentials — the actual SDK call
    // is deferred until this function is invoked at runtime.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Ratelimit } = require('@upstash/ratelimit') as {
      Ratelimit: {
        new (cfg: unknown): UpstashLimiter;
        slidingWindow: (max: number, window: string) => unknown;
      };
    };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Redis } = require('@upstash/redis') as {
      Redis: { new (cfg: { url: string; token: string }) : unknown };
    };

    const windowSeconds = Math.ceil(windowMs / 1000);
    const redis = new Redis({ url, token });
    const limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(max, `${windowSeconds} s`),
      prefix: `ratelimit:${name}`,
    });
    upstashLimiters.set(cacheKey, limiter);
    return limiter;
  } catch {
    return null;
  }
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Check (and count) a rate-limit request.
 *
 * @param name     Bucket name, e.g. 'auth-challenge-ip'
 * @param key      Per-entity key, e.g. an IP address or wallet address
 * @param max      Max requests allowed in the window
 * @param windowMs Window length in milliseconds (default 60 s)
 */
export async function checkRateLimitAsync(
  name: string,
  key: string,
  max: number,
  windowMs = 60_000,
): Promise<RateLimitResult> {
  const limiter = getUpstashLimiter(name, max, windowMs);
  if (limiter) {
    try {
      const result = await limiter.limit(key);
      const resetAt = result.reset; // Upstash returns Unix seconds for reset
      return {
        allowed: result.success,
        remaining: result.remaining,
        resetAt: resetAt * 1000,
      };
    } catch {
      // Fall through to in-memory on transient Redis errors
    }
  } else if (!warnedAboutMemory && process.env.NODE_ENV === 'production') {
    warnedAboutMemory = true;
    log.info('rateLimit: using per-instance in-memory limiter (UPSTASH_REDIS_REST_URL not set)');
  }

  return memoryLimit(name, key, max, windowMs);
}

/**
 * Synchronous in-memory rate limit check.
 * Used by routes that cannot await (legacy callers). Upstash is not available
 * in synchronous mode — this always uses the in-memory backend.
 * Prefer checkRateLimitAsync for new code.
 */
export function checkRateLimit(
  name: string,
  key: string,
  max: number,
  windowMs = 60_000,
): RateLimitResult {
  return memoryLimit(name, key, max, windowMs);
}

// ─── IP extraction ───────────────────────────────────────────────────────────

/**
 * Extract the real client IP from a request.
 *
 * Trust model:
 *   TRUST_PROXY=vercel    → x-vercel-forwarded-for (Vercel sets this; it cannot be forged)
 *                           fallback: x-real-ip
 *   TRUSTED_PROXY_HOPS=N  → take the Nth entry from the right of x-forwarded-for.
 *                           Default N=0 means: return 'unknown' (safest on unknown infra).
 *
 * Never trust x-forwarded-for[0] blindly — attackers can prepend arbitrary IPs.
 */
export function getClientIp(req: Request): string {
  const trustProxy = process.env.TRUST_PROXY;

  if (trustProxy === 'vercel') {
    const vff = req.headers.get('x-vercel-forwarded-for');
    if (vff) return vff.split(',')[0].trim();
    const realIp = req.headers.get('x-real-ip');
    if (realIp) return realIp.trim();
    return 'unknown';
  }

  const hops = parseInt(process.env.TRUSTED_PROXY_HOPS ?? '0', 10);
  if (hops <= 0) {
    // No proxy trust configured: use x-real-ip (set by socket layer) or unknown.
    const realIp = req.headers.get('x-real-ip');
    return realIp?.trim() ?? 'unknown';
  }

  // Take the N-th entry from the right (the outermost trusted proxy adds the last entry).
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded.split(',').map((s) => s.trim());
    const idx = parts.length - hops;
    if (idx >= 0 && parts[idx]) return parts[idx];
  }

  return 'unknown';
}

// ─── 429 response headers ────────────────────────────────────────────────────

/**
 * Build standard rate-limit headers for a 429 response.
 */
export function rateLimitHeaders(
  result: RateLimitResult,
  max: number,
): Record<string, string> {
  const retryAfter = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
  return {
    'Retry-After': String(retryAfter),
    'RateLimit-Limit': String(max),
    'RateLimit-Remaining': String(result.remaining),
    'RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
  };
}

/** TEST-ONLY: clears all in-memory buckets. */
export function _resetRateLimits(): void {
  buckets.clear();
  callsSincePrune = 0;
  upstashLimiters.clear();
  warnedAboutMemory = false;
}
