# Scanner

Real-time discovery of newly launched Solana tokens.

## Architecture (Phase 06)

Browser → `/api/market/new?mode=...` → `src/lib/market/dexscreener.ts` → DexScreener API

**All DexScreener calls are server-side only.** The browser never contacts DexScreener directly (GH-F05 fix).

## Data sources

- **DexScreener public API** (no key required):
  - `GET /token-profiles/latest/v1` — latest token profiles
  - `GET /token-boosts/latest/v1` — boosted tokens
  - `GET /latest/dex/tokens/{addr1,addr2,...}` — batch pair lookup (up to 30 per request)
  - `GET /latest/dex/search?q=` — search by name/CA
- Scan modes: `latest`, `boosted`, or `both` (default `both`).

## API Routes

| Route | Description |
|---|---|
| `GET /api/market/new?mode=latest\|boosted\|both` | Fetches latest profiles, batch-resolves pairs, returns scored tokens |
| `GET /api/market/token/[address]` | Returns pair data + score for a specific Solana mint address |
| `GET /api/market/summary` | Returns token count, top gainer, top narrative |

All routes return `{ data, updatedAt, source: "dexscreener", stale: boolean }`.

Headers: `Cache-Control: s-maxage=10, stale-while-revalidate=30`

## Freshness & caching

| Mechanism | Value |
|---|---|
| Client React Query poll interval | 15 seconds (paused when tab hidden) |
| Server LRU cache per address | 5 minutes (`CACHE_TTL_MS` in `dexscreener.ts`) |
| API route Cache-Control | s-maxage=10, stale-while-revalidate=30 |
| Fetch timeout | 8 seconds |
| Retry policy | 1× on 429/5xx with jitter (~1-1.5s) |
| Circuit breaker | opens after 5 failures, resets after 30s |

## Request count (before vs after phase 06)

| Scenario | Before (N+1) | After (batch) |
|---|---|---|
| 30 tokens, mode=both | 1 (profiles) + 30 (pairs) = 31 | 1 (profiles) + 1 (batch /tokens/addr1,addr2,...) = 2 |
| 60 tokens | 61 | 1 + 2 = 3 |

## Scoring methodology

Two independent scores, both 0-100 (`src/lib/scoring.ts`, phase 04/06).

### Opportunity score (`hitungSkor` / `calculateOpportunityScore`) — higher = more attractive

| Factor | Weight | Scoring rule |
|---|---|---|
| Volume quality | 25 pts | volume24h / liquidity ratio: ≥5 → 25, ≥2 → 18, ≥1 → 12, ≥0.5 → 6 |
| Price momentum | 25 pts | composite 5m×0.3 + 1h×0.4 + 6h×0.2 + 24h×0.1; 50% composite → 25 pts |
| Liquidity depth | 20 pts | ≥$100k → 20, ≥$50k → 16, ≥$20k → 12, ≥$5k → 7, ≥$1k → 3 |
| Age factor | 15 pts | **GH-F02 fix**: `Number.isFinite(age) && age > 0` required. <1h→15, <3h→12, <6h→9, <12h→6, <24h→3. age=0/null/NaN = **0 pts** (unknown age) |
| Buy pressure | 15 pts | buy% ≥70%→15, ≥60%→10, ≥50%→5 |

**GH-F02 fix**: `marketCap=0/null/undefined` → 0 pts for mcap component (was incorrectly scoring `mcap <= 250_000` for `mcap=0`). `marketCap` must be `> 0 && isFinite` to receive any mcap score.

### Risk score (`calculateRiskScore`) — higher = riskier

| Factor | Weight | Rule |
|---|---|---|
| Mint authority active | 25 pts | from on-chain `getMint` |
| Freeze authority active | 15 pts | from on-chain `getMint` |
| Top-10 holder concentration | 25 pts | >80%→25, >60%→18, >40%→10, >20%→4 |
| Red flags | 20 pts | ≥4→20, ≥2→12, ≥1→5 |
| Liquidity lock | **flag only** | **GH-F07 fix**: no longer adds +20 pts. Always reported as `liquidityLock: 'unknown'`. Displayed as informational flag in UI. |

**GH-F07 fix**: `top10HolderPercent` now uses floating-point precision (`(top10Sum * 10000n) / supply / 100`) instead of integer division. Pool/vault accounts cannot be reliably excluded without full account parsing; value is labelled "(includes pool/vault est.)".

RPC calls are lazy (only on detail open), cached 5 minutes per mint, max 3 concurrent.

## Narrative classification (`src/lib/narrative.ts`)

**GH-F03 fix**: replaced three duplicated `includes()` substring matches with `classifyNarrative()` using `\b`-word-boundary tokenization. "Rain" ≠ AI, "Education" ≠ Meme.

Categories: AI · Meme · RWA · Gaming · DeFi · DePIN · Social · Uncategorized (default).

## CSV export security

**GH-S11 fix**: cells starting with `= + - @ \t \r` are prefixed with `'` to prevent formula injection in spreadsheet applications. File includes BOM (UTF-8) and a dated filename.

## Limitations

- DexScreener is a free public API — aggressive load can trigger 429s. The circuit breaker protects the server.
- Volume/liquidity figures can be manipulated (wash trading). The score is a heuristic, not a buy signal.
- Liquidity lock status is always `unknown` (no on-chain lock data from DexScreener).
- Pool/vault accounts in top-10 holder calculation cannot always be excluded; estimates are labelled.
- Market cap: when `marketCap = 0` from DexScreener, it means unknown — displayed as "—" in UI, 0 score contribution.
- **This score is not financial advice.**
