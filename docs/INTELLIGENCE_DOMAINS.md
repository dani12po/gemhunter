# GEM HUNTER — Intelligence Domain Status

**Branch:** `upgrade/pro-redesign`  
**Updated:** Phase 05

---

## Domain Status Matrix

| Domain | Code | Status | Notes |
|--------|------|--------|-------|
| **Global Market Intelligence** | A | partial | Solana only via DexScreener. Market summary at `/api/market/summary`. Token list via `/api/market/new`. Multi-chain: not yet. |
| **Token & Contract Intelligence** | B | partial | Token detail page at `/app/token/[address]`. Market data, risk indicators (mint/freeze authority, holder %). No on-chain verification for EVM. Contract audit: not available. |
| **On-chain & Wallet Intelligence** | C | partial | Solana wallet balances at `/app/wallet/[address]` via `/api/wallet/[address]`. Native SOL + SPL token balances only. No transaction history, no smart-money tracking, no whale detection. |
| **DeFi Intelligence** | D | planned | Stub page at `/app/defi`. No TVL, pool, or yield data sources connected. |
| **Opportunity Intelligence** | E | planned | Stub page at `/app/opportunities`. Airdrop/campaign tracking not yet implemented. |
| **Research & News Intelligence** | F | planned | Stub page at `/app/research`. No news aggregation or project dossier sources connected. |
| **Portfolio & Monitoring** | G | partial | Watchlist exists (localStorage). No always-on monitoring, no alerts, no connected wallet portfolio. Historical activity tracked in localStorage (recent transactions). |

---

## Domain A — Global Market Intelligence

**Status:** partial

- Solana token scanner active via DexScreener free tier.
- Market summary (`/api/market/summary`): top gainer, narrative, token count.
- Token list (`/api/market/new`): new and trending tokens, Solana only.
- **Missing:** multi-chain market overview, global market cap, sector grouping, chart/history.

---

## Domain B — Token & Contract Intelligence

**Status:** partial

- Token detail page at `/app/token/[address]`.
- Price panel: USD price, 5m/1h/24h change, liquidity, volume, market cap.
- Risk indicators: mint authority, freeze authority, top-10 holder %, red flags.
- Score breakdown: opportunity score + risk score with reasons and confidence.
- Liquidity lock: always `unknown` — no on-chain lock registry is queried.
- **Missing:** contract verification, full holder distribution, historical price chart, EVM support.

---

## Domain C — On-chain & Wallet Intelligence

**Status:** partial

- Wallet lookup at `/app/wallet/[address]`.
- API at `/api/wallet/[address]`: Solana only, rate-limited (20/min/IP).
- Returns native SOL balance and SPL token holdings.
- Address validation: Solana only; EVM → 422 CHAIN_NOT_SUPPORTED.
- **Missing:** transaction history, whale/large transfer detection, smart-money tracking, portfolio value estimation, EVM support.

---

## Domain D — DeFi Intelligence

**Status:** planned

- Stub page at `/app/defi` with informational banner.
- Will include: protocol TVL, pool analytics, staking/lending/yield data, protocol risk.
- Yield data will separate advertised APY from estimated realized returns.

---

## Domain E — Opportunity Intelligence

**Status:** planned

- Stub page at `/app/opportunities` with informational banner.
- Will include: airdrop tracking, ecosystem point programs, early-stage campaigns.
- Will not promise rewards or encourage ToS violations.

---

## Domain F — Research & News Intelligence

**Status:** planned

- Stub page at `/app/research` with informational banner.
- Will include: news aggregation (source URL, publisher, publishedAt), narrative tracking, project dossiers.
- Will label content as reported facts, analysis, or opinion.

---

## Domain G — Portfolio & Monitoring

**Status:** partial

- Watchlist: up to `MAX_WATCHLIST` tokens stored in localStorage.
- Recent activity: last N transactions stored in localStorage.
- **Missing:** always-on monitoring, price alerts, connected wallet portfolio, P&L tracking.
- Note: Vercel serverless functions do not support daemon/WebSocket workers. Monitoring requires a separate worker runtime not yet provisioned.

---

## Provenance Requirements

Every data panel must carry:
- `source`: provider name (e.g. DexScreener, Solana RPC)
- `fetchedAt`: Unix timestamp of when data was fetched
- `freshness`: fresh / stale / unknown
- `confidence`: high / medium / low / unknown

Unknown values remain unknown — they are never displayed as safe or zero.
