# P04 — Market Data Layer Report

**Branch:** `upgrade/pro-redesign`
**Date:** 2026-12-10
**Baseline:** 739 tests, tsc 0 errors, build PASS (P01+P02)

---

## Pre-flight Note

| Check | Result |
|---|---|
| `git log` | On branch `upgrade/pro-redesign`, HEAD was P02 report |
| Baseline tests | 739 pass (46 files) |
| Baseline typecheck | 0 errors |
| `lightweight-charts` in package.json | No — installed as part of P04 |
| GeckoTerminal adapter | Did not exist — created |
| `NormalizedCandle` in domain/market.ts | Did not exist — added |

---

## Tasks Completed

### Task 1 — GeckoTerminal Provider Adapter

**File:** `src/lib/providers/adapters/geckoterminal.ts`

- `fetchOHLCV(poolAddress, timeframe, limit)` — calls GeckoTerminal `/api/v2/networks/solana/pools/{addr}/ohlcv/{tf}?aggregate={n}&limit={limit}&currency=usd`
- Timeout: 8s via AbortController
- Retry: 1× with ~500ms+jitter backoff on 5xx/network; never retries on 429/4xx
- Circuit breaker: opens after 5 consecutive failures, half-open after 30s (module-level, matches manager.ts pattern)
- Response validation: zod schema on the full API shape including ohlcv_list row tuples
- Timestamps converted from Unix seconds → milliseconds
- Fallback: returns `{status:'unavailable', data:null}` — no fabricated candles
- `ProviderAdapter` object with `healthCheck()` using a known USDC/SOL pool

**GeckoTerminal API research:**
- Base URL: `https://api.geckoterminal.com/api/v2`
- Rate limit: 30 requests/minute (free public tier) — confirmed from CoinGecko support docs
- No API key required on free tier
- Terms: `https://www.geckoterminal.com/terms` (owner must verify commercial display rights)
- Recorded in `docs/DATA_LICENSING_POLICY.md` §1.5

**Optional secondary:** `src/lib/providers/adapters/jupiterPrice.ts` — price cross-check against Jupiter Price API v2. If divergence exceeds `JUPITER_PRICE_DIVERGENCE_PCT` (default 5%), adds warning to result.

**Registry:** GeckoTerminal added to `src/lib/providers/registry.ts` with:
- `id='geckoterminal'`, `tier='free-public'`, `authType='none'`
- `rateLimit: {requestsPerMinute: 30}`, `timeoutMs: 8000`, `defaultStaleAfterMs: 60000`
- `licenseClass: 'public'`

### Task 2 — Domain Types

Added to `src/lib/domain/market.ts` (additive only — no existing types removed):

```typescript
export type Timeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';
export interface NormalizedCandle { timestamp, open, high, low, close, volume, provenance }
export interface LiquiditySnapshot { timestamp, liquidityUsd, reserve0, reserve1, provenance }
export interface PriceSeries { candles, timeframe, pairAddress, provenance[] }
```

### Task 3 — Service Layer

Added to `src/lib/intelligence/services/marketService.ts`:

- `getPriceSeries(pairAddress, timeframe, limit)` — delegates to GeckoTerminal adapter
- `getLiquiditySeries(pairAddress)` — derives current snapshot from DexScreener. Explicitly notes historical depth limitation (D6): only one point-in-time snapshot; historical time-series requires paid indexer. `reserve0='0'` per KNOWN_LIMITATIONS #6.
- `getMarketDepthEstimate(pairAddress, tradeAmounts)` — constant-product AMM approximation. Returns `{status:'unavailable'}` when liquidity is 0 or reserves unavailable.

### Task 4 — API Routes

**`GET /api/market/history/[address]?tf=1h&limit=200`**
- File: `src/app/api/market/history/[address]/route.ts`
- Address namespace check: EVM → 422 `CHAIN_NOT_SUPPORTED`
- Timeframe validation: must be one of `1m/5m/15m/1h/4h/1d`
- Rate limit: `market/history` bucket (60/min)
- Cache: `s-maxage=30, stale-while-revalidate=60`
- Returns `PriceSeries` or `{status:'unavailable', warnings}`

**`GET /api/market/liquidity/[address]`**
- File: `src/app/api/market/liquidity/[address]/route.ts`
- Same address validation and rate limiting
- Returns `{data: LiquiditySnapshot[], warnings[], missingFields[]}` or `{status:'unavailable'}`

Both routes added to `RATE_LIMITS` table in `src/lib/security/rateLimits.ts`.

### Task 5 — Chart Components

**Installed:** `lightweight-charts@5.4.0` (Apache 2.0 — recorded in `docs/DATA_LICENSING_POLICY.md` §1.6)

**`src/components/charts/`:**

| Component | Description |
|---|---|
| `CandleChart.tsx` | CandlestickSeries + HistogramSeries via lightweight-charts v5. Dynamic import inside `useEffect` (chart code is never SSR'd). Theme from CSS tokens. Timeframe switcher. Footer: source · timeframe · StaleDataBadge · attribution. |
| `LiquidityChart.tsx` | SVG area chart for liquidity snapshots. Single point shown when only current snapshot available (with explanation). |
| `Sparkline.tsx` | Inline SVG sparkline for scanner rows, no external lib. |
| `BuySellBar.tsx` | Horizontal bar with `--gh-green` / `--gh-red` token colors. ARIA meter role. |
| `PriceImpactCurve.tsx` | Constant-product AMM estimates for $1k/$10k/$50k. Hidden with explanation when reserves unavailable (D6). |
| `ChartSkeleton.tsx` | Loading state matching chart dimensions. |
| `index.ts` | Barrel exports with lazy-load instructions in JSDoc. |

All heavy chart components (CandleChart, LiquidityChart) intended for use with `next/dynamic ssr:false` — verified they do not appear in first-load JS shared chunks.

### Task 6 — Token Page Update

**`src/app/(app)/app/token/[address]/page.tsx`** — full replacement with tabbed layout:

| Tab | Content |
|---|---|
| Overview | ScoreBreakdown + BuySellBar + PriceImpactCurve |
| Chart | CandleChart (lazy) with timeframe switcher 1m/5m/1h/4h/1d |
| Liquidity | LiquidityChart (lazy) + liquidity stats |
| Holders | Typed placeholder: "Coming in P05" |
| Trades | Typed placeholder: "Coming in P05" |
| Risk | Existing risk report (token permissions + red flags) |

- URL hash synced: `?tab=chart` etc. via `window.history.replaceState`
- Loading states use existing skeleton components
- Tabs use `@radix-ui/react-tabs` via existing `Tabs` component

### Task 7 — Deterministic Price Analysis

**`src/lib/analysis/priceAnalysis.ts`:**

- `analyzePriceSeries(series, liquidityUsd?, buys24h?, sells24h?)` → `PriceAnalysis`
- `trend`: slope-based (> +2% = up, < -2% = down, else sideways)
- `volatility`: mean(|high-low|/close) × 100 (ATR-like normalized %)
- `volumeSpike`: last candle volume > 2× series average
- `liquidityVolumeRatio`: total volume / provided liquidity
- `buySellImbalance`: (buys-sells)/total × 100%
- `washTradingHint`: vol/liq ratio > 50× — explicitly labelled as *hint*
- `summary`: `{observed[], calculated[], unknown[]}` per vision doc §3.1

---

## Quality Gate Results

| Check | Result |
|---|---|
| `tsc --noEmit` | ✅ 0 errors |
| `vitest run` | ✅ 767 tests pass (739 baseline + 28 new) |
| `npm run build` | ✅ PASS |
| lightweight-charts in first-load JS | ✅ Not present (in separate lazy chunks only) |
| API key in client bundle | ✅ No `GECKO_API_KEY` or `JUPITER_API_KEY` found |
| `docs/DATA_LICENSING_POLICY.md` updated | ✅ GeckoTerminal §1.5, lightweight-charts §1.6 |

---

## Commits

```
feat(providers): geckoterminal adapter with OHLCV, circuit breaker, zod validation; jupiter price cross-check
feat(charts): CandleChart, LiquidityChart, Sparkline, BuySellBar, PriceImpactCurve, ChartSkeleton; install lightweight-charts Apache 2.0
feat(token): tabbed token page and market service layer with history/liquidity API routes
feat(analysis): deterministic price analysis with trend/volatility/wash hint; GeckoTerminal and priceAnalysis unit tests
```

---

## Known Limitations Carried Forward

- **D6:** `reserve0`/`reserve1` are `'0'` from DexScreener public API — `PriceImpactCurve` shows an explanation when reserves are unavailable instead of fabricating data.
- **Liquidity history:** Only the current snapshot is returned by `getLiquiditySeries`. Historical time-series requires a paid indexer.
- **GeckoTerminal terms:** Owner must review `https://www.geckoterminal.com/terms` for commercial display rights before production deployment.
- **P05 placeholders:** Holders and Trades tabs show typed "Coming in P05" labels.
