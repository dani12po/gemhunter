# GEM HUNTER — Architecture Overview

**Branch:** upgrade/pro-redesign  
**Updated:** 2026-12-09 (Phase 02)

---

## System Architecture Diagram

```mermaid
graph TB
  subgraph Access["Access Layer"]
    WEB["Web App\n(Next.js)"]
    API["REST API\n(/api/**)"]
    MCP["MCP Gateway\n(Model Context Protocol)"]
  end

  subgraph Intelligence["Intelligence Engine"]
    MARKET["Market Intelligence\n(price, volume, pairs)"]
    RISK["Risk & Contract\n(mint, holders, flags)"]
    PORTFOLIO["Portfolio\n(balances, P&L)"]
    AI["AI Layer\n(Ollama / deterministic)"]
    OPPORTUNITY["Opportunity\n(scoring, gems)"]
  end

  subgraph Data["Data Layer"]
    PROVIDER["Provider Adapters\n(DexScreener, Jupiter, ...)"]
    CACHE["In-Memory Cache\n(LRU, TTL-based)"]
    PROVENANCE["Provenance Tracker\n(freshness, confidence)"]
  end

  subgraph Chain["Chain Layer"]
    SOLANA["Solana Adapter\n(active)"]
    EVM["EVM Adapter\n(stub — planned)"]
    REGISTRY["Chain Registry\n(capability-based)"]
  end

  WEB & API & MCP --> MARKET & RISK & AI
  MARKET & RISK & AI --> PROVIDER
  PROVIDER --> CACHE
  PROVIDER --> PROVENANCE
  PROVIDER --> SOLANA & EVM
  REGISTRY --> SOLANA & EVM
  OPPORTUNITY --> MARKET & RISK
```

---

## Layer Descriptions

### Access Layer

The access layer contains all entry points for external consumers. Each entry point is **thin**: it validates input, calls Intelligence Engine services, and serializes output. No business logic lives here.

| Component | Technology | Notes |
|---|---|---|
| Web App | Next.js 14 App Router | Server Components + Client Components |
| REST API | Next.js API Routes | JSON over HTTP, rate-limited, auth-gated |
| MCP Gateway | Model Context Protocol | AI agent integration, same service layer as API |

**Rule:** All three entry points call the same service functions. No duplicate logic.

### Intelligence Engine

The intelligence engine contains all domain logic. It is organized into service modules that are independent of the access layer and the data layer.

| Domain | Description | Phase |
|---|---|---|
| **Market Intelligence** | Price, volume, liquidity, pairs, trending tokens | Phase 03+ |
| **On-chain Intelligence** | Wallet activity, smart money, holder tracking | Phase 05+ |
| **Token & Contract Intelligence** | Mint/freeze authority, holder concentration, risk report | Active (Phase 01-02) |
| **DeFi Intelligence** | Liquidity pool analysis, yield, TVL | Phase 06+ |
| **Opportunity Intelligence** | Gem scoring, airdrop tracking, early projects | Phase 04+ |
| **Research & News Intelligence** | On-chain news signals, social sentiment | Phase 07+ |
| **Portfolio & Monitoring** | Balance tracking, P&L, alerts | Phase 05+ |
| **AI Intelligence & Automation** | Ollama-powered summaries, deterministic fallback | Active (AI route) |
| **Developer Infrastructure** | API docs, MCP tools, rate limit info | Active (MCP layer) |

### Data Layer

The data layer normalizes raw provider responses into the domain types defined in `src/lib/domain/`. Every piece of data leaving this layer carries a `DataProvenance` record.

| Component | Description |
|---|---|
| Provider Adapters | One adapter per data source. Output is always `ProviderResult<T>`. |
| In-Memory Cache | LRU cache per adapter (DexScreener: 5 min TTL, 500 entries max). |
| Provenance Tracker | Attaches `fetchedAt`, `freshness`, `confidence`, `licenseClass` to every response. |

Current providers:
- **DexScreener** — market data, token profiles, boosted tokens (Solana, free tier).

Planned providers (future phases):
- **Jupiter** — swap quotes, token list (Solana).
- **Birdeye** — extended token analytics (Solana).
- **Moralis / Alchemy** — EVM chain data (EVM, Phase 2+).

### Chain Layer

The chain layer manages chain-specific adapters and a central registry. The registry is **capability-based**: UI components query `chainHasCapability(chainId, feature)` before rendering chain-specific features.

| Component | Description |
|---|---|
| Solana Adapter | Full implementation: balances, metadata, pairs, swaps, risk analysis. |
| EVM Adapter | Stub only. Returns `CapabilityNotSupportedError` for all methods. |
| Chain Registry | 10 chains registered. Only Solana Mainnet/Devnet are `supported: true`. |

---

## Shared Data Contracts

All cross-layer data types live in `src/lib/domain/`:

```
src/lib/domain/
├── provenance.ts    — DataProvenance, ProviderResult<T>, freshness helpers
├── identity.ts      — ChainQualifiedAddress, formatAssetId, parseAssetId
├── market.ts        — NormalizedToken, NormalizedMarketSnapshot
└── index.ts         — barrel re-export
```

These types are **additive**: they extend (not replace) the existing types in `src/lib/chain/types.ts`.

---

## ADR Index

| ADR | Title | Status |
|---|---|---|
| [ADR-001](adr/ADR-001-unified-intelligence-engine.md) | Unified Intelligence Engine | ACCEPTED |
| [ADR-002](adr/ADR-002-provider-adapter-contracts.md) | Provider Adapter Contracts | ACCEPTED |
| [ADR-003](adr/ADR-003-chain-capability-model.md) | Chain Capability Model | ACCEPTED |
| [ADR-004](adr/ADR-004-data-freshness-provenance.md) | Data Freshness and Provenance | ACCEPTED |
| [ADR-005](adr/ADR-005-no-database.md) | No Persistent Database | ACCEPTED |
| [ADR-006](adr/ADR-006-canonical-quota-ledger.md) | Canonical Global Quota Ledger | **OPEN** |
| [ADR-007](adr/ADR-007-local-ai-workers.md) | Local AI and Self-Hosted Workers | ACCEPTED |

---

## Current State vs. Target

| Dimension | Current (Phase 02) | Target (Phase 10) |
|---|---|---|
| Chains | Solana only (active) | 10 chains with capability-aware adapters |
| Data providers | DexScreener | DexScreener + Jupiter + Birdeye + EVM providers |
| Domains | Market + Risk (partial) | All 9 domains |
| Quota enforcement | Per-instance in-memory | Global (pending ADR-006) |
| AI | Ollama optional + deterministic fallback | Multi-model, evidence-grounded |
| Provenance | Implemented in market + risk | All service responses |
