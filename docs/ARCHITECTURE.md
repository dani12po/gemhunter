# GEM HUNTER — Architecture Document

**Version:** Phase 02  
**Last updated:** 2025-01-01

---

## 1. Executive Summary

GEM HUNTER is a universal multi-chain crypto intelligence platform. It aggregates on-chain data, market data, and risk analysis across multiple blockchains into a single Next.js 14 application. The platform targets crypto traders and developers who need actionable intelligence about tokens and liquidity pools, with a focus on early-stage and meme-coin markets.

The platform is Solana-first. Additional chains are added in phases as chain adapters reach production quality. All features are gated by an on-chain subscription program — no server-side database stores user identity or entitlement.

---

## 2. Architecture Overview

```mermaid
flowchart TD
    UI["Browser UI\n(Next.js 14 App Router)"]
    DT["Domain Types\nsrc/lib/chain/types.ts"]
    CA["Chain Adapters\nIChainAdapter interface"]
    SOL["SolanaAdapter\nPhase 01 live"]
    EVM["EVMAdapter\nPhase 02+ planned"]
    DS["Data Sources\nDexScreener · Jupiter\nRPC · Coingecko"]
    RISK["Risk Engine\nsrc/lib/risk/"]
    SCORE["Scoring / Risk Report"]
    TX["Transaction Construction\nRaydium SDK · Jupiter API"]
    AI["AI Inference\nPhase 05 · local model"]
    SUB["Subscription Verifier\nsrc/lib/subscription/"]
    MCP["MCP / API Gateway\nPhase 07"]
    CHAIN["Solana / EVM Chains"]

    UI --> DT
    DT --> CA
    CA --> SOL
    CA --> EVM
    SOL --> DS
    EVM --> DS
    DS --> RISK
    RISK --> SCORE
    SOL --> TX
    TX --> CHAIN
    SCORE --> AI
    AI --> UI
    SUB --> UI
    MCP --> CA
    MCP --> SUB
```

---

## 3. Product Modules

| Module                      | Description                                                                                                                      | Min. Plan      |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| **Discover**                | Real-time feed of new token launches on Solana and EVM chains. Filters by age, liquidity, volume change.                         | Free           |
| **Token Intelligence**      | Deep-dive page per token: metadata, holder distribution, liquidity depth, price history, risk score.                             | Free (limited) |
| **Risk Center**             | Automated risk analysis: mint authority, freeze authority, liquidity lock status, top-holder concentration, honeypot indicators. | Free (3/day)   |
| **Smart Money**             | Tracks wallet clusters associated with early-entry alpha. Shows positions, entry prices, PnL estimates.                          | Pro            |
| **Trading (Swap)**          | In-app swap via Jupiter (Solana) and future DEX aggregators. Includes slippage controls and transaction preview.                 | Free           |
| **Portfolio**               | Wallet-connected portfolio view: token balances, LP positions, unrealized PnL, historical cost basis.                            | Free           |
| **AI Research**             | Natural language queries about tokens and market activity. Answers grounded in freshly fetched on-chain data.                    | Free (3/day)   |
| **Alerts**                  | Price and liquidity threshold alerts delivered via browser notifications or webhook.                                             | Starter        |
| **Developer / Agent (MCP)** | MCP gateway for AI agents to query GEM HUNTER data programmatically. Full API surface.                                           | Pro/Elite      |
| **Billing**                 | On-chain subscription management: view plan, subscribe, check expiry.                                                            | Free           |
| **Docs**                    | In-app documentation for all features, API reference, and integration guides.                                                    | Free           |

---

## 4. Layer Descriptions

### Browser UI

Next.js 14 App Router with React Server Components where data is static (documentation, marketing) and Client Components where wallet interaction or real-time data is needed. No server-side user sessions.

### Domain Types (`src/lib/chain/types.ts`)

Canonical type definitions used across all layers. Amounts are `string` or `bigint` base units. Decimals are carried separately and used only for display. `ChainId` is a branded string to prevent accidental cross-chain confusion.

### Chain Adapters (`src/lib/chain/`)

Each chain has an adapter class implementing `IChainAdapter`. The `ChainRegistry` (`registry.ts`) maps chain IDs to adapter metadata and capability flags. A chain is not shown in the UI until `supported: true` in the registry.

### Data Source Adapters

Provider-specific fetch logic (DexScreener, Jupiter, on-chain RPC). Called by chain adapters, not directly by UI components. Responses are normalized to domain types before returning. Caching (TTL 60s) happens at this layer.

### Risk Engine (`src/lib/risk/`)

Stateless functions that consume `TokenMetadata`, `PairInfo`, and `MarketSnapshot` to produce `RiskReport` with `RiskFinding[]`. Severity aggregation and risk scoring are pure functions.

### Transaction Construction

Raydium SDK for pool creation, liquidity management, and LP burns. Jupiter API for swaps. Transactions are built unsigned and returned to the UI for wallet signing — the server never holds signing keys.

### AI Inference (`src/lib/ai/` — Phase 05)

Local model inference layer. Takes a user query + freshly-fetched on-chain evidence and returns a grounded response. No third-party AI API calls without explicit user consent. Quota enforced per subscription plan.

### Subscription Verifier (`src/lib/subscription/`)

Reads the on-chain subscription program PDA for a wallet. Caches results for 60 seconds. Never reads `localStorage` as proof. Returns `SubscriptionEntitlement` with `plan`, `expiresAt`, and `verified` flag.

### MCP / API Gateway (Phase 07)

HTTP gateway implementing the Model Context Protocol. Auth via signed JWT derived from on-chain subscription. Rate-limited by plan. Read-only for Free/Starter; full access for Elite.

---

## 5. Capability Interface Summary

| Capability            | Solana (Phase 1) | EVM (Phase 2+) |
| --------------------- | ---------------- | -------------- |
| `getNativeBalance`    | ✅               | Planned        |
| `getTokenBalances`    | ✅               | Planned        |
| `getTokenMetadata`    | ✅               | Planned        |
| `discoverPairs`       | ✅               | Planned        |
| `getMarketData`       | ✅               | Planned        |
| `getTransaction`      | ✅               | Planned        |
| `simulateTransaction` | ✅               | Planned        |
| `buildSwap`           | ✅               | Planned        |
| `getRiskData`         | ✅               | Planned        |

All Solana capabilities are listed as supported in the registry. The `SolanaAdapter` class stubs are in place; full implementation is Phase 04.

---

## 6. Multi-Chain Roadmap

| Phase | Chain         | Namespace | Chain ID              | Status                 |
| ----- | ------------- | --------- | --------------------- | ---------------------- |
| 1     | Solana        | `solana`  | `solana:mainnet-beta` | Live (Solana-only MVP) |
| 1     | Solana Devnet | `solana`  | `solana:devnet`       | Live (dev/test)        |
| 2     | Ethereum      | `evm`     | `evm:1`               | Planned                |
| 3     | BNB Chain     | `evm`     | `evm:56`              | Planned                |
| 4     | Base          | `evm`     | `evm:8453`            | Planned                |
| 5     | Arbitrum      | `evm`     | `evm:42161`           | Planned                |
| 6     | Polygon       | `evm`     | `evm:137`             | Planned                |
| 7     | Sui           | `sui`     | `sui:mainnet`         | Planned                |
| 8     | TON           | `ton`     | `ton:mainnet`         | Planned                |
| 9     | Avalanche     | `evm`     | `evm:43114`           | Planned                |

A chain is not advertised in the UI until `supported: true` in `src/lib/chain/registry.ts`.

---

## 7. Normalized Domain Types Summary

All cross-layer data uses these normalized types from `src/lib/chain/types.ts`:

- **`ChainId`** — branded string `"namespace:id"`. Never use raw strings where `ChainId` is expected.
- **`AssetId`** — `{ chain: ChainId; address: string }`. Canonical asset identifier.
- **`TokenMetadata`** — includes `source` (where metadata came from) and `fetchedAt` (freshness).
- **`MarketSnapshot`** — includes `maxStaleMs` (UI must display data age and warn when stale).
- **`SwapQuote`** — all amounts in base units as strings. Never floats.
- **`RiskReport`** — contains `RiskFinding[]` with severity, evidence, and confidence score.
- **`SubscriptionEntitlement`** — `plan`, `expiresAt`, `verified`. Never trust without `verified: true`.

---

## 8. Phased Migration Plan

| Phase  | Name                   | Key deliverables                                                                                                                                                     |
| ------ | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **02** | PRODUCT_ARCHITECTURE   | Security fixes (Burn LP, lockLpTokens, upload route, hardcoded decimals, API key exposure, network default). Chain adapter interface + types skeleton. ADRs 001–007. |
| **03** | UI_UX_REDESIGN         | Design system (tokens, components). CSP headers. npm vulnerability overrides. Jupiter API key moved server-side.                                                     |
| **04** | MULTICHAIN_ENGINES     | Full SolanaAdapter implementation. Data source adapters (DexScreener, Jupiter). EVM adapter stub. Existing scanner/Raydium/Jupiter code migrated to use adapters.    |
| **05** | NATIVE_AI_INTELLIGENCE | AI inference layer. Local model integration. Evidence grounding pipeline. AI Research module UI.                                                                     |
| **06** | ONCHAIN_SUBSCRIPTIONS  | Solana subscription program (audited). SubscriptionVerifier wired to program. Billing module UI.                                                                     |
| **07** | MCP_AGENT_PLATFORM     | MCP gateway. JWT auth tied to subscription. Per-plan quota enforcement. Developer module UI.                                                                         |
| **08** | SECURITY_REDTEAM       | Penetration test against Phase 07 build. Fix all findings. Final npm audit.                                                                                          |
| **09** | DOCUMENTATION_DELIVERY | Complete in-app docs. API reference. Integration guides. README rewrite.                                                                                             |
| **10** | FINAL_RELEASE_GATE     | Performance profiling. Accessibility audit. Final security sign-off. Production deployment checklist.                                                                |

---

## 9. Security Decisions Summary

See [ADR-007](ADRs/ADR-007-security-boundaries.md) for the full security boundary document.

Key invariants:

- No private key storage anywhere.
- No server-side wallet signing.
- On-chain verification for all entitlements.
- Network default is devnet (mainnet requires explicit env opt-in).
- Burn LP tokens only when `mintAuthority` matches a known Raydium CPMM program.
- `lockLpTokens` blocked until a verified escrow program is deployed.

---

## 10. Dependency Map

```mermaid
flowchart TD
    UI["UI Components"]
    PAGES["App Pages"]
    ADAPTERS["Chain Adapters"]
    TYPES["Domain Types"]
    RISK_LIB["Risk Engine"]
    SUB_LIB["Subscription Verifier"]
    NET_LIB["Network Defaults"]
    DS["Data Sources\n(DexScreener, Jupiter, RPC)"]
    REGISTRY["Chain Registry"]
    AI_LIB["AI Inference\n(Phase 05)"]

    PAGES --> UI
    PAGES --> ADAPTERS
    PAGES --> SUB_LIB
    UI --> ADAPTERS
    ADAPTERS --> TYPES
    ADAPTERS --> DS
    ADAPTERS --> REGISTRY
    RISK_LIB --> TYPES
    ADAPTERS --> RISK_LIB
    AI_LIB --> TYPES
    AI_LIB --> RISK_LIB
    UI --> NET_LIB
    SUB_LIB --> TYPES
```
