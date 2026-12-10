# Caching Strategy — GEM HUNTER

> **Note:** No mandatory paid Redis or database is used. All caching is in-memory per serverless instance.  
> Cache state resets on cold start. This is acceptable for the current architecture (see ADR-001).

Last updated: Phase 09 (2026-12-10)

---

## Summary Table

| Data Type | Cache Location | TTL / Stale Threshold | Cache-Control Header | Max Entries |
|---|---|---|---|---|
| DexScreener pair data (per address) | Server in-memory LRU (`pairCache` in `dexscreener.ts`) | 5 minutes stale, evicted on read | `s-maxage=10, stale-while-revalidate=30` | 500 entries |
| Market new/boosted token list | Edge/CDN via route header | 10s CDN, 30s stale-while-revalidate | `s-maxage=10, stale-while-revalidate=30` | CDN-managed |
| Market summary (gainer, narrative) | Edge/CDN via route header | 10s CDN, 30s stale-while-revalidate | `s-maxage=10, stale-while-revalidate=30` | CDN-managed |
| AI analysis result | None (no cache on AI route) | Per-request; quota enforced | None | N/A |
| Auth challenge nonce | Server in-memory Map (nonces) | 5 minutes TTL, one-time-use | None (not cacheable) | 10,000 entries |
| Rate limit counters | Server in-memory Map (per IP/wallet) | Per sliding window | None | Per route |
| Subscription entitlement | In-memory per request parse | No cache (re-verified each request) | None | N/A |

---

## Per-Route Cache Details

### `/api/market/new`

```typescript
// Cache-Control response header
'Cache-Control': 's-maxage=10, stale-while-revalidate=30'
```

- CDN caches the response for 10 seconds.
- During the next 30 seconds, CDN serves the stale response while revalidating in the background.
- The underlying DexScreener fetch uses the in-memory LRU with 5-minute TTL per token address.
- On error (503): same `s-maxage=10, stale-while-revalidate=30` — CDN can serve last-good response briefly.

### `/api/market/summary`

```typescript
// Cache-Control response header  
'Cache-Control': 's-maxage=10, stale-while-revalidate=30'
```

- Same policy as `/api/market/new`.
- Returns `stale: true` in payload when DexScreener data is unavailable.
- Error fallback: `{ data: null, stale: true }` — clients must handle null and display "data unavailable".

### `/api/market/token/[address]`

- Dynamic per-address route.
- DexScreener pair data served from in-memory LRU (5-minute TTL).
- No CDN cache (`force-dynamic`).

---

## In-Memory LRU (`src/lib/market/dexscreener.ts`)

```typescript
const CACHE_TTL_MS = 5 * 60 * 1000;   // 5 minutes
const MAX_CACHE_ENTRIES = 500;          // evict oldest when full
const BATCH_SIZE = 30;                  // DexScreener max addresses per request
```

The LRU uses a plain JavaScript `Map` with FIFO eviction (oldest key removed when over 500 entries). This is an approximation of LRU — full LRU ordering is not implemented. For 500 entries of pair data (~2 KB each), memory impact is approximately 1 MB per serverless instance.

**Circuit breaker:** 5 consecutive DexScreener failures open the circuit for 30 seconds. All requests return stale cached data or error during the open window.

---

## Concurrent Request Deduplication

DexScreener batched fetches deduplicate concurrent requests for the same address set within the same instance. If 10 requests arrive for the same token within 100ms, only 1 upstream call is made. This is implemented via a `Promise` cache (in-flight map) in `dexscreener.ts`.

---

## Rate Limit Windows (not data cache, but affects upstream call rate)

```typescript
// Approximate values from src/lib/security/rateLimits.ts
market/new:     { max: 30, windowMs: 60_000 }   // 30 req/min per IP
market/summary: { max: 60, windowMs: 60_000 }   // 60 req/min per IP
market/token:   { max: 60, windowMs: 60_000 }   // 60 req/min per IP
```

These limits reduce upstream DexScreener call volume even without Redis.

---

## N+1 RPC Call Analysis

Current state (Phase 09 audit):

| Risk | Location | Status |
|---|---|---|
| Batch fetch: 30 addresses per DexScreener call | `dexscreener.ts:fetchPairsBatch` | ✅ Implemented |
| In-flight deduplication | `dexscreener.ts` | ✅ Implemented |
| Scanner fan-out: profiles → pairs | `market/new/route.ts` | ✅ Batched (30 per call) |
| Wallet multi-token RPC calls | `wallet/route.ts` | ⚠️ Potential N+1 (each token = 1 RPC call) — acceptable at current scale, monitor as user volume grows |
| AI route: no upstream data fetch | `ai/analyze/route.ts` | ✅ No external fetch (uses deterministic analyzer by default) |

**Recommendation:** When wallet portfolio feature is expanded (multiple tokens per wallet), implement batch RPC calls using `getMultipleAccounts` instead of individual `getAccountInfo` calls.

---

## Optional Redis (Upstash)

Redis is optional and not required for caching. It is currently wired for:
- Cross-instance rate limiting (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`)

It is **not** used as a data cache tier. The in-memory LRU is sufficient for single-instance deployments.

If Redis were added for caching (a future decision requiring owner approval):
- TTL policy should match the in-memory values (5 min for pair data)
- Key format: `gh:pair:{address_lowercase}`
- Never cache subscription entitlement or auth tokens in Redis without additional signing

---

## Provider Terms and Caching Compliance

| Provider | Public API Rate Limit (approximate) | Caching Allowed | Notes |
|---|---|---|---|
| DexScreener | ~300 req/min (unauthenticated) | Yes | Terms unverified for redistribution; see DATA_LICENSING_POLICY.md |
| Solana RPC (public) | ~100 req/s | In-memory only | Public endpoint; switch to paid RPC for production |
| Jupiter | ~600 req/min (public) | Yes | Terms unverified for redistribution |
| Raydium | No rate limit documented | In-memory only | On-chain data; RPC-bound |

> **Important:** Provider rate limits and terms change. Verify at deployment time against each provider's current documentation.
