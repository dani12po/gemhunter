# GEM HUNTER — Data Licensing Policy

> **Disclaimer:** Provider terms change. This document requires regular review whenever a provider updates its terms of service. Treat any entry marked "unverified" as the most restrictive class until a formal review is completed.

---

## Purpose

This document records the data licensing status and usage rules for every external data provider integrated into GEM HUNTER. Its goal is to prevent accidental redistribution of data that providers restrict, and to ensure the platform respects the terms under which each data source is accessed.

---

## 1. Provider Licensing Status

### 1.1 DexScreener

| Field | Value |
|---|---|
| API type | Public REST API (no key required) |
| Cost | Free (rate-limited) |
| Terms URL | https://dexscreener.com/terms *(owner must review)* |
| Data rights assumed | `commercial-display` — displaying token/pair data in the UI |
| Redistribution status | **UNVERIFIED** — do not redistribute raw API responses to third parties until terms are reviewed |
| Caching policy | Not publicly documented; apply conservative default (60 seconds) |
| Rate limit | ~300 req/min on public tier |
| Review status | Unverified as of audit date |

**Usage rules:**
- Allowed: Displaying market, token, and pair data to authenticated GEM HUNTER users.
- Not allowed until reviewed: Re-exporting raw DexScreener responses via any GEM HUNTER API endpoint or MCP tool that serves third-party clients.
- Action required: Owner must review https://dexscreener.com/terms and update this entry.

---

### 1.2 Solana RPC

| Field | Value |
|---|---|
| API type | JSON-RPC (public endpoint) |
| Cost | Free (public endpoint, quota may be throttled) |
| Terms URL | https://docs.solana.com/api |
| Data rights assumed | `internal-use` — on-chain state queries for internal platform logic |
| Redistribution status | **UNVERIFIED** — standard RPC terms apply |
| Caching policy | On-chain data can be cached up to 5 minutes (configurable via `defaultStaleAfterMs`) |
| Review status | Unverified as of audit date |

**Usage rules:**
- Allowed: Querying token accounts, balances, and transaction history to power platform features.
- Not allowed: Serving raw RPC response payloads to third-party clients without review.
- Operational note: High-volume usage requires a paid RPC provider key (Helius, QuickNode, etc.). The platform must degrade gracefully when the public endpoint is rate-limited.

---

### 1.3 Jupiter

| Field | Value |
|---|---|
| API type | Public REST API (optional key) |
| Cost | Free for swap routing |
| Terms URL | https://station.jup.ag/docs *(review required)* |
| Data rights assumed | `internal-use` — swap quote and routing data |
| Redistribution status | **UNVERIFIED** — requires explicit license review |
| Caching policy | Swap quotes are time-sensitive; cache ≤30 seconds |
| Review status | Unverified as of audit date |

**Usage rules:**
- Allowed: Fetching swap routes and quotes for GEM HUNTER users initiating swaps.
- Not allowed until reviewed: Exposing Jupiter routing data as a standalone API endpoint served to third parties.
- Action required: Owner must review Jupiter's API terms to confirm commercial-display and any redistribution rights.

---

### 1.4 Raydium

| Field | Value |
|---|---|
| API type | Public REST API + open-source SDK |
| Cost | Free |
| Terms URL | https://docs.raydium.io *(review required)* |
| SDK license | See package `@raydium-io/raydium-sdk` for the SDK license file |
| Data rights assumed | `internal-use` — pool/AMM data for swap routing and market display |
| Redistribution status | **UNVERIFIED** — API data rights separate from SDK license |
| Caching policy | Pool data can be cached up to 60 seconds |
| Review status | Unverified as of audit date |

**Usage rules:**
- Allowed: Using the open-source Raydium SDK for swap construction; querying the public API for pool and market data.
- Not allowed until reviewed: Re-distributing raw Raydium API responses to third-party clients.
- Note: The SDK license governs use of the SDK code, not the API data. Both must be reviewed separately.

---

### 1.5 GeckoTerminal

| Field | Value |
|---|---|
| API type | Public REST API (no key required on free tier) |
| Base URL | https://api.geckoterminal.com/api/v2 |
| Cost | Free (rate-limited) |
| Terms URL | https://www.geckoterminal.com/terms *(owner must review for commercial use)* |
| Data rights assumed | `public` — displaying OHLCV/pool data to GEM HUNTER users |
| Redistribution status | **UNVERIFIED** — do not redistribute raw API responses to third parties until terms are reviewed |
| Rate limit | 30 requests/minute on free public tier |
| Caching policy | 60 seconds (matches `defaultStaleAfterMs` in registry) |
| Review status | Unverified as of P04 integration date |

**Usage rules:**
- Allowed: Fetching OHLCV candle data to display price charts to authenticated GEM HUNTER users.
- Not allowed until reviewed: Re-exporting raw GeckoTerminal responses via any GEM HUNTER API endpoint or MCP tool that serves third-party clients.
- Action required: Owner must review https://www.geckoterminal.com/terms and confirm commercial-display rights, then update this entry to `approvalState: 'approved'`.
- Attribution note: GeckoTerminal is operated by CoinGecko. The chart footer displays "Source: GeckoTerminal" per their attribution expectations.

---

### 1.6 Lightweight Charts (TradingView)

| Field | Value |
|---|---|
| Package | `lightweight-charts` v5.4.0 |
| Repository | https://github.com/tradingview/lightweight-charts |
| License | Apache 2.0 |
| Maintained by | TradingView |
| Attribution required | No strict attribution requirement under Apache 2.0, but charts display "Powered by lightweight-charts (Apache 2.0)" in the footer as good practice |
| Redistribution | Permitted under Apache 2.0 (source modifications must be noted) |
| Commercial use | Permitted under Apache 2.0 |
| Review status | **Approved** — Apache 2.0 is a standard OSS license permitting commercial use |

**Usage rules:**
- Allowed: Using lightweight-charts in GEM HUNTER to render candlestick and volume charts.
- Allowed: Distributing the app with lightweight-charts included.
- Required: Retain the Apache 2.0 license notice in the package (this is handled automatically by npm/bundler).
- Note: The chart footer in `CandleChart.tsx` displays "Powered by lightweight-charts (Apache 2.0)" as attribution.

---

## 2. Platform Policy Rules

These rules apply to all providers integrated into GEM HUNTER, present and future.

### 2.1 Display vs. redistribution

Do not expose raw provider data through any GEM HUNTER API, MCP tool, or webhook to third-party clients unless:
1. The provider's terms explicitly grant redistribution rights, **and**
2. The provider entry in `procurementDefaults.ts` lists `'redistribution'` in `dataRights`, **and**
3. That entry has `approvalState: 'approved'` with a named approver.

### 2.2 Internal-only data

Do not display data to end users when the provider's `licenseClass` is `'internal-only'`. This applies even if the data is technically accessible.

### 2.3 Caching policy

Cache provider data for no longer than the `cachingPolicyHours` specified in the provider's `ProviderProcurementConfig`, converted to milliseconds. If `cachingPolicyHours` is undefined, apply the `defaultStaleAfterMs` from the provider's `ProviderConfig` in `registry.ts`.

For time-sensitive data (swap quotes, real-time prices), always respect the lower of the platform cache limit and any provider-specified maximum.

### 2.4 Paid provider requirement

Any paid data provider — including upgrading a free-tier provider to a paid plan — must have:
1. A `ProviderProcurementConfig` entry in `procurementDefaults.ts` (or a dedicated registry file) with `approvalState: 'approved'`.
2. A named `approvedBy` and `approvalDate`.
3. A `monthlyBudgetCapUsd` greater than zero that the owner has explicitly set.

No paid provider may be activated programmatically. Owner must enable it manually.

### 2.5 New provider onboarding

Before integrating a new data provider:
1. Add a `ProviderProcurementConfig` entry with `approvalState: 'pending'`.
2. Record the terms URL and data rights class you have identified.
3. Owner reviews and sets `approvalState: 'approved'` or `'rejected'` with notes.
4. Update this document with the provider's section.

### 2.6 No raw re-distribution

Do not re-distribute raw provider data — in full or in part — to third parties (other services, other APIs, public endpoints) without explicit license review and owner approval. Summarised, aggregated, or derived data must still be evaluated case by case.

---

## 3. Review Schedule

This document should be reviewed:
- When any provider updates its terms of service.
- When a new data provider is added.
- At minimum once per calendar year.
- Before activating any paid plan for an existing provider.

**Responsible party:** Platform owner / legal reviewer.

---

## 4. Relationship to Other Documents

| Document | Relationship |
|---|---|
| `src/lib/providers/procurementDefaults.ts` | Machine-readable source of truth for provider data rights and approval state |
| `src/lib/providers/registry.ts` | Technical provider configuration (capabilities, rate limits, timeouts) |
| `docs/REVENUE_ALLOCATION_FRAMEWORK.md` | How subscription revenue is allocated to provider upgrades |
| `docs/UNIT_ECONOMICS.md` | Cost assumptions used in break-even and margin calculations |

---

*Content was reviewed for accuracy at audit date. Provider terms change — treat all 'unverified' entries as the most restrictive class until a formal review is completed.*
