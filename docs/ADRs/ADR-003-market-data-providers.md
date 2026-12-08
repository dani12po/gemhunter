# ADR-003: Market Data Providers

**Status:** Accepted  
**Date:** 2025-01-01  
**Deciders:** GEM HUNTER architecture team

---

## Context

GEM HUNTER needs price, liquidity, volume, and pair data for tokens across multiple chains. This data is external and volatile. We must decide which providers to use, how to handle failures, and how to communicate data freshness to users.

Candidates evaluated:

- DexScreener (free tier, broad DEX coverage, no API key required for basic use)
- Jupiter token list + price API (Solana-only, authoritative for Solana token metadata)
- CoinGecko (broader asset coverage, rate-limited free tier)
- Birdeye (Solana-focused, requires API key, good historical data)
- Moralis (EVM-focused, requires API key)

---

## Decision

**Primary:** DexScreener for all chains. It covers Solana, EVM, and several others from a single API, requires no API key for basic use, and returns pair-level data (price, liquidity, volume, age) suitable for the discovery and intelligence features.

**Secondary:** Jupiter token list (`tokens.jup.ag`) for Solana token metadata and decimals. This is the most complete Solana token registry and returns `decimals` reliably, making it the first lookup in `fetchTokenByMint`.

**Tertiary:** Solana public RPC (`getAccountInfo` with `jsonParsed`) for decimals when Jupiter and DexScreener both fail to return them. This is a last-resort fallback, not a primary path.

**CoinGecko:** Optional, used only if explicitly configured via `NEXT_PUBLIC_COINGECKO_API_KEY`. Not a dependency for core features.

---

## Staleness policy

Every `MarketSnapshot` carries a `maxStaleMs` field. The UI must:

- Display the data age (e.g. "Updated 45s ago") wherever prices are shown.
- Show a warning indicator if `Date.now() - snapshot.timestamp > snapshot.maxStaleMs`.
- Never claim "real-time" prices if the polling interval is greater than 15 seconds.

Default `maxStaleMs` values:

- DexScreener pair data: 60,000 ms (1 minute)
- Jupiter price: 30,000 ms (30 seconds)
- On-chain RPC data: 10,000 ms (10 seconds)

---

## Rate limit mitigations

DexScreener's free tier has undocumented rate limits. To stay within them:

- Cache each `AssetId` response in memory with a 60-second TTL before making a new request.
- On HTTP 429, back off with exponential delay (1s, 2s, 4s) up to 3 retries, then surface an error to the user.
- Never fan out more than 5 concurrent DexScreener requests from a single page load.
- If a paid DexScreener plan or API key becomes available, inject it via `NEXT_PUBLIC_DEXSCREENER_API_KEY`.

---

## Consequences

### Positive

- Zero required API keys for basic operation (DexScreener free tier + Jupiter public endpoints).
- Pair-level data from DexScreener includes pool address, DEX name, and liquidity — enough for the Risk Center and Discover features without additional calls.
- Jupiter covers the long tail of Solana tokens including Pump.fun launches.

### Negative

- DexScreener free tier has no SLA. During high-volume periods, 429s are possible. Degrade gracefully rather than failing hard.
- CoinGecko and Birdeye coverage varies by chain. For Phase 04 EVM support, additional providers may be needed per chain.
- DexScreener does not return `decimals` for tokens — this must come from Jupiter or on-chain RPC, adding a second call per unknown token.

---

## Related ADRs

- ADR-002: chain adapters (which adapter calls which provider)
- ADR-007: security boundaries (no NEXT_PUBLIC exposure of paid API keys)
