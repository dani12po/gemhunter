# Scanner

Real-time discovery of newly launched Solana tokens.

## Data source

- **DexScreener public API** (no key, rate-limited):
  - `https://api.dexscreener.com/token-profiles/latest/v1` — latest token profiles
  - `https://api.dexscreener.com/token-boosts/latest/v1` — boosted tokens (paid promotion signal)
  - `https://api.dexscreener.com/latest/dex/tokens/{mint}` — pair lookup per token
  - `https://api.dexscreener.com/latest/dex/search?q=` — search
- Scan modes: `latest`, `boosted`, or `both` (default `both`).
- Wallet-side balances/history come from Solana RPC, not DexScreener.

## Freshness

| Mechanism                    | Value                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------ |
| Scan interval                | **15 seconds** (`useScanner` polling)                                                            |
| Pairs cache TTL (adapter)    | 60 s (`PAIRS_CACHE_TTL`, `src/lib/chain/solana/index.ts`)                                        |
| Metadata cache TTL (adapter) | 300 s                                                                                            |
| Fetch timeout                | 15 s per request                                                                                 |
| Token accumulation           | tokens persist in client state across scans (snapshot diffing for liquidity/volume/price deltas) |

Data can therefore be up to ~60 s stale for pair discovery, and DexScreener's own indexing lag (typically tens of seconds for brand-new pools) applies on top.

## Scoring methodology

Two independent scores, both 0-100 (`src/lib/scoring.ts`, Phase 04).

### Opportunity score (`calculateOpportunityScore`) — higher = more attractive

| Factor          | Weight | Scoring rule                                                                          |
| --------------- | ------ | ------------------------------------------------------------------------------------- |
| Volume quality  | 25 pts | volume24h / liquidity ratio: ≥5 → 25, ≥2 → 18, ≥1 → 12, ≥0.5 → 6                      |
| Price momentum  | 25 pts | composite of 5m×0.3 + 1h×0.4 + 6h×0.2 + 24h×0.1; 50% composite → full 25 pts, clamped |
| Liquidity depth | 20 pts | ≥$100k → 20, ≥$50k → 16, ≥$20k → 12, ≥$5k → 7, ≥$1k → 3                               |
| Age factor      | 15 pts | <1h → 15, <3h → 12, <6h → 9, <12h → 6, <24h → 3                                       |
| Buy pressure    | 15 pts | buy% ≥70% → 15, ≥60% → 10, ≥50% → 5                                                   |

### Risk score (`calculateRiskScore`) — higher = riskier

| Factor                      | Weight | Rule                                                                                                                                                                     |
| --------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Mint authority active       | 25 pts | from on-chain `getMint` check                                                                                                                                            |
| Freeze authority active     | 15 pts | from on-chain `getMint` check                                                                                                                                            |
| Top-10 holder concentration | 25 pts | >80% → 25, >60% → 18, >40% → 10, >20% → 4                                                                                                                                |
| Liquidity lock evidence     | 20 pts | **no lock data is available from market feeds — always missing and always adds a conservative 20 pts**                                                                   |
| Red flags count             | 15 pts | ≥4 flags → 15, ≥2 → 8, ≥1 → 3 (flags from `deteksiRedFlag`: liquidity drops, sell pressure, low liquidity, no socials, volume spikes, price drops, top-10 concentration) |

Both results return `reasons` (human-readable, points-attributed), `confidence` (high/medium/low based on how many inputs were missing), and `missingData` (which factors could not be computed).

There is also a legacy 0-100 `hitungSkor` and a `hitungGemScore` label (ULTRA GEM / GEM / POTENTIAL / WATCH / NORMAL) used by the original scanner UI.

## Presets

Filter presets in `src/lib/constants.ts`: `gem`, `safe`, `degen`, `narrative`, `custom` (liquidity/volume/age/txn/mcap bounds per preset).

## Caveats

- **Rate limits:** DexScreener is a free public API; aggressive polling can get throttled. The 15 s client-side interval is within its published guidance, but there is no server-side proxy or backpressure for scanner traffic (finding SEC-08).
- **Data can be stale or wrong:** DexScreener aggregates third-party data; liquidity/volume figures can lag or be manipulated (wash trading inflates volume ratios — the main scoring input).
- **The score is not a buy signal.** It is a ranking heuristic over market data only. It does not constitute financial advice.
- **Export CSV** does not sanitize formula-injection characters (SEC-11, open).
- Reserve amounts from `discoverPairs` are always `'0'` (DexScreener API limitation).
