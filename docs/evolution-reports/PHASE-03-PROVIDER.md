# PHASE 03 — UNIFIED DATA PROVIDER MANAGER & DATA QUALITY

**Branch:** upgrade/pro-redesign  
**Base commit:** c228972  
**Date:** 2026-12-09  

---

## Objective

Replace scattered data-fetching calls with a modular provider system. All providers default to free/public sources. API keys are optional and server-side only. No paid provider is required for the app to boot.

---

## New Files

### `src/lib/providers/types.ts`

Provider interface contract:

- `ProviderPricingClass` — `'free-public' | 'free-with-key' | 'paid' | 'unknown'`
- `ProviderAuthType` — `'none' | 'optional-key' | 'required-key'`
- `ProviderStatus` — `'healthy' | 'degraded' | 'down' | 'unknown'`
- `ProviderCapabilities` — 7 boolean flags: `marketData`, `tokenMetadata`, `pairDiscovery`, `onChainRisk`, `swapRouting`, `portfolioData`, `newsData`
- `ProviderConfig` — full configuration per provider: id, domains, chainCoverage, capabilities, pricing, auth, rateLimit, timeouts, staleAfterMs, licenseClass, docs/terms URLs
- `ProviderHealthStatus` — ephemeral status: status, lastCheckedAt, lastSuccessAt, errorMessage, estimatedCostClass
- `ProviderAdapter<TInput, TOutput>` — generic adapter interface: config + healthCheck + fetch

### `src/lib/providers/registry.ts`

Provider registry — single source of truth for all configured providers:

- `getProvider(id)` — lookup by stable ID
- `listProviders()` — all registered providers
- `getProvidersByCapability(cap)` — filter by capability key
- `estimatedCostClass(pricingClass)` — maps pricing class to cost label

Registered providers:

| ID | Display Name | Pricing | Auth | Capabilities |
|---|---|---|---|---|
| `dexscreener` | DexScreener API | free-public | none | marketData, tokenMetadata, pairDiscovery |
| `solana-rpc` | Solana RPC | free-with-key | optional-key | tokenMetadata, onChainRisk, portfolioData |
| `jupiter` | Jupiter Aggregator | free-with-key | optional-key | marketData, swapRouting |
| `raydium` | Raydium API | free-public | none | marketData, pairDiscovery, swapRouting |

### `src/lib/providers/manager.ts`

Provider manager — orchestrates fetch-with-fallback, circuit breakers, and retry:

- `fetchWithFallback(primaryId, fallbackIds, input, capability)` — tries primary first; falls back only to providers that support the same capability; returns `{ status: 'unavailable', data: null }` if all fail
- Circuit breaker per provider: opens after 5 consecutive failures, half-opens after 30 seconds
- Retry: max 3 attempts (1 initial + 2 retries) for network/5xx errors; exponential backoff with ±40% jitter
- No retry for 4xx; no retry for 429 without backoff
- Fallback warning logged via `console.warn` (no PII)
- `registerAdapter(adapter)` / `getAdapter(id)` — runtime adapter registry
- `resetCircuit(id)` — test helper

### `src/lib/providers/adapters/dexscreener.ts`

DexScreener adapter — wraps existing `fetchPairsBatchWithProvenance`:

- `dexscreenerAdapter` — implements `ProviderAdapter<DexScreenerInput, NormalizedMarketSnapshot[]>`
- `config`: pricingClass=`'free-public'`, authType=`'none'`, rateLimit=300/min, timeoutMs=8000, staleAfterMs=60000
- `healthCheck()` — fetches USDC address as connectivity probe; returns healthy/degraded/down
- `fetch({ addresses })` — delegates to `fetchPairsBatchWithProvenance`, no logic duplication
- Original `src/lib/market/dexscreener.ts` is untouched (backward compatible)

### `src/lib/providers/quality.ts`

Data quality engine — `checkMarketDataQuality(snapshot, provenance)`:

- Schema validity: checks `priceUsd`, `liquidity24hUsd`, `pairAddress`, `assetId`
- Freshness: compares `Date.now() - fetchedAt` vs `staleAfterMs`
- Outlier detection: `priceUsd <= 0`, `liquidity24hUsd < 0`, `volume24hUsd < 0`, `txCount24h < 0`
- Confidence determination:
  - `'high'` — fresh + no missing fields + no outliers
  - `'medium'` — stale ≤ 2× staleAfterMs, no other problems
  - `'low'` — stale > 2× staleAfterMs, OR missing fields, OR outliers present
  - `'unknown'` — freshness unknown AND validity unknown
- `confidenceFactors[]` — human-readable reasons; never a single mystery number
- Non-fatal warnings for missing optional fields (marketCapUsd, dexId)

### `src/lib/providers/status.ts`

Provider status summary — `getProviderStatusSummary()`:

- Returns `ProviderHealthStatus[]` for all registered providers
- Derives status from in-memory circuit breaker state (ephemeral, not persisted)
- Maps pricingClass → estimatedCostClass
- No API keys or sensitive URLs in output

### `src/lib/providers/index.ts`

Barrel re-export for `@/lib/providers`.

---

## Modified Files

### `src/app/api/health/route.ts`

Added `providers: ProviderHealthStatus[]` field to GET `/api/health` response:
- Calls `getProviderStatusSummary()` from `@/lib/providers/status`
- No API keys, no internal URLs in the response

---

## Test Files

### `src/lib/__tests__/providerManager.test.ts` (10 tests)

- `fetchWithFallback` — primary succeeds → returns primary result
- `fetchWithFallback` — primary fails → uses fallback
- `fetchWithFallback` — all fail → returns `{ status: 'unavailable', data: null }`
- Fallback provider lacks capability → skipped, returns unavailable
- Circuit breaker opens after 5 failures → rejects subsequent calls immediately
- Circuit half-open after timeout → allows one attempt
- DexScreener quality: fresh + valid → confidence HIGH
- DexScreener quality: stale data → confidence MEDIUM
- Quality engine: `priceUsd=0` → outlier warning
- Quality engine: missing `priceUsd` → missing critical fields

### `src/lib/__tests__/dataQuality.test.ts` (21 tests)

- Valid fresh snapshot → confidence HIGH, all checks pass
- Stale ≤ 2× → freshness stale, confidence MEDIUM
- Stale > 2× → confidence LOW
- Missing pairAddress → missing critical fields, isValid false
- Missing priceUsd → missing critical fields, isValid false
- Missing liquidity → missing critical fields, isValid false
- priceUsd=0, negative price, negative liquidity, negative volume → outliers detected
- fetchedAt=0 → freshness unknown

---

## Zero-Cost-First Validation

| Check | Result |
|---|---|
| DexScreener requires no API key | ✅ pricingClass=`'free-public'`, authType=`'none'` |
| Solana RPC uses optional key | ✅ authType=`'optional-key'`, falls back to public endpoint |
| No paid provider required for dev | ✅ All registered providers are free-public or free-with-key |
| All providers fail → partial/unavailable | ✅ Returns `{ status: 'unavailable', data: null }` with warning messages |

---

## Quality Gate

| Check | Result | Detail |
|---|---|---|
| tsc | ✅ 0 errors | `tsc --noEmit` clean |
| lint | ✅ 0 errors | No new errors; warnings are pre-existing from baseline |
| vitest | ✅ 483/483 | +31 new tests (452 existing + 31 new) |
| build | ⚠ pre-existing | `/legal/privacy` prerender error — same as Phase 02 baseline |

---

## Files Changed

### New files
- `src/lib/providers/types.ts`
- `src/lib/providers/registry.ts`
- `src/lib/providers/manager.ts`
- `src/lib/providers/quality.ts`
- `src/lib/providers/status.ts`
- `src/lib/providers/index.ts`
- `src/lib/providers/adapters/dexscreener.ts`
- `src/lib/__tests__/providerManager.test.ts`
- `src/lib/__tests__/dataQuality.test.ts`
- `docs/evolution-reports/PHASE-03-PROVIDER.md`

### Modified files
- `src/app/api/health/route.ts` — added `providers` field to health response

### Unchanged (read-only)
- `src/lib/market/dexscreener.ts` — original preserved, adapter wraps it
- `src/lib/domain/provenance.ts`
- `src/lib/domain/market.ts`
- `src/lib/chain/adapter.ts`

---

## Deferred Items

| Item | Reason | Target Phase |
|---|---|---|
| Jupiter adapter implementation | No live integration to wrap yet | Phase 04+ |
| Raydium adapter implementation | No live integration to wrap yet | Phase 04+ |
| Solana RPC adapter implementation | Wraps chain adapter; needs Phase 04 service layer | Phase 04 |
| Cross-provider disagreement checks | Requires ≥2 adapters returning same capability | Phase 05+ |
| `src/lib/env/server.ts` paid-provider warning | No paid providers registered; warning not needed yet | Phase 05+ |
| Persistent rate-limit tracking | No DB per ADR-005; ephemeral circuit breaker sufficient | Deferred |

---

## Decisions

- **No paid providers registered**: The registry only includes free-public and free-with-key providers. The app can boot with zero API keys.
- **DexScreener not duplicated**: The adapter wraps `fetchPairsBatchWithProvenance` from Phase 02 — no logic is duplicated.
- **Circuit breaker in manager, not adapter**: Each adapter is stateless; the manager owns circuit state so it can coordinate fallback decisions.
- **Confidence factors over single score**: `DataQualityReport.confidenceFactors[]` explains why confidence is low/medium — no opaque number.
- **Health endpoint extended additively**: New `providers` field added; existing `deps` field unchanged — backward compatible.
