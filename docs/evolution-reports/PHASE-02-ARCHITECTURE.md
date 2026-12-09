# PHASE 02 — PRODUCT ARCHITECTURE & SHARED DATA CONTRACTS

**Branch:** upgrade/pro-redesign  
**Base commit:** 9d5ca33  
**Date:** 2026-12-09  

---

## Objective

Establish a shared domain model and data contracts that the Web app, REST API, and MCP gateway can all consume. Define the architecture through ADRs before adding more providers or pages.

---

## Domain Model — New Files

### `src/lib/domain/provenance.ts`

New shared types for data provenance:

- `DataProvenance` — carries `providerId`, `sourceName`, `fetchedAt`, `staleAfterMs`, `freshness`, `confidence`, `licenseClass`.
- `ProviderResult<T>` — generic wrapper returned by all provider adapters: `data | null`, `provenance[]`, `warnings[]`, `missingFields[]`, `status`.
- `isStale(p)` — returns true if `Date.now() - fetchedAt > staleAfterMs`.
- `computeFreshness(p)` — computes the `freshness` field from timestamps.
- `makeProvenance(partial)` — factory that auto-computes `freshness`.

### `src/lib/domain/identity.ts`

New chain-qualified address types:

- `ChainNamespace` — `'solana' | 'evm' | 'sui' | 'ton' | 'unknown'`.
- `ChainQualifiedAddress` — `{ namespace, chainId, address }`. Addresses are normalized: EVM lowercased, others as-is.
- `toChainQualifiedAddress(namespace, chainId, address)` — factory with normalization.
- `formatAssetId(cqa)` — serializes to `'solana:mainnet-beta:EPjFWdd5...'`.
- `parseAssetId(str)` — parses back to `ChainQualifiedAddress | null`.

### `src/lib/domain/market.ts`

Canonical market data types:

- `NormalizedToken` — chain-scoped token metadata (name, symbol, decimals, tags, provenance).
- `NormalizedMarketSnapshot` — point-in-time price/volume/liquidity snapshot. All monetary values are `string` (decimal-safe). Includes `provenance: DataProvenance`.

### `src/lib/domain/index.ts`

Barrel re-export for `@/lib/domain` — imports from one place.

---

## Integration Points — Existing Domains Modified

### Domain 1: Market data (`src/lib/market/dexscreener.ts`)

**Additive changes — existing exports unchanged.**

New provenance-wrapped functions added:

- `fetchPairsBatchWithProvenance(addresses)` → `ProviderResult<NormalizedMarketSnapshot[]>`
  - `providerId: 'dexscreener'`, `staleAfterMs: 60_000`, `licenseClass: 'public'`
  - Maps each `DexPair` to `NormalizedMarketSnapshot` via `pairToMarketSnapshot()`.
  - Returns `status: 'partial'` when some addresses have no pairs.

- `fetchLatestPairsWithProvenance(mode)` → `ProviderResult<NormalizedMarketSnapshot[]>`
  - Wraps `fetchLatestProfiles` + `fetchPairsBatchWithProvenance`.
  - Falls through gracefully when profiles are empty or batch fetch fails.

Both functions reuse the existing LRU cache and circuit breaker via the underlying `fetchPairsBatch` / `fetchLatestProfiles` calls. No behavior change to existing functions.

### Domain 2: Risk analysis (`src/lib/scanner/riskAnalyzer.ts` + `src/lib/chain/types.ts`)

**Additive changes — existing `RiskReport` shape compatible with all existing consumers.**

`RiskReport` in `src/lib/chain/types.ts` extended with **optional** fields:
- `provenance?: DataProvenance[]` — sources consulted.
- `confidence?: 'high' | 'medium' | 'low' | 'unknown'` — derived from missing data count.
- `missingData?: string[]` — fields that could not be checked.

`analyzeTokenRiskV2` in `riskAnalyzer.ts` now populates all three fields:
- `provenance: [{ providerId: 'solana-rpc', staleAfterMs: 300_000, ... }]`
- `confidence` derived from missing data: 0 missing → 'high', ≤2 → 'medium', else → 'low'.
- `missingData` includes `'top10HolderPercent'` when RPC call fails, and always `'liquidityLockEvidence'`.

---

## Architecture Decision Records

| ADR | Title | Status |
|---|---|---|
| ADR-001 | Unified Intelligence Engine | ACCEPTED |
| ADR-002 | Provider Adapter Contracts | ACCEPTED |
| ADR-003 | Chain Capability Model | ACCEPTED |
| ADR-004 | Data Freshness and Provenance | ACCEPTED |
| ADR-005 | No Persistent Database | ACCEPTED |
| ADR-006 | Canonical Global Quota Ledger | **OPEN — requires owner decision** |
| ADR-007 | Local AI and Self-Hosted Workers | ACCEPTED |

ADR-006 is intentionally left OPEN. The choice of quota ledger backend (Upstash Redis, on-chain, or accept inconsistency) is a product and business decision. Engineering has not selected an option.

---

## Architecture Documentation

- `docs/architecture/ARCHITECTURE.md` — system diagram (Mermaid), layer descriptions, 9 product domains, ADR index, current-state vs target table.
- `docs/architecture/adr/` — 7 ADR files.

---

## Deferred Items

| Item | Reason | Target Phase |
|---|---|---|
| `src/lib/intelligence/` service layer | No features to service-ize yet — contracts first | Phase 03 |
| EVM adapter implementation | No real EVM data source configured | Phase 02+ |
| Solana Devnet capability map | Devnet capabilities not explicitly declared | Phase 03 |
| Birdeye / Jupiter provider adapters | Not in scope for this phase | Phase 03 |
| UI freshness indicator | UI work deferred until service layer is ready | Phase 04 |
| ADR-006 quota ledger | Requires owner decision | Phase 08 |

---

## Quality Gate

| Check | Result | Detail |
|---|---|---|
| tsc | ✅ 0 errors | `npm run typecheck` clean |
| lint | ✅ 0 errors | 86 warnings — same count as Phase 01 baseline |
| vitest | ✅ 452/452 | All existing tests pass; no new tests added (types-only phase) |
| build | ⚠ pre-existing | `/legal/terms` Element type invalid — pre-existing, not introduced here |

---

## Files Changed

### New files
- `src/lib/domain/provenance.ts`
- `src/lib/domain/identity.ts`
- `src/lib/domain/market.ts`
- `src/lib/domain/index.ts`
- `docs/architecture/ARCHITECTURE.md`
- `docs/architecture/adr/ADR-001-unified-intelligence-engine.md`
- `docs/architecture/adr/ADR-002-provider-adapter-contracts.md`
- `docs/architecture/adr/ADR-003-chain-capability-model.md`
- `docs/architecture/adr/ADR-004-data-freshness-provenance.md`
- `docs/architecture/adr/ADR-005-no-database.md`
- `docs/architecture/adr/ADR-006-canonical-quota-ledger.md`
- `docs/architecture/adr/ADR-007-local-ai-workers.md`
- `docs/evolution-reports/PHASE-02-ARCHITECTURE.md`

### Modified files
- `src/lib/market/dexscreener.ts` — added provenance-wrapped helpers (additive)
- `src/lib/chain/types.ts` — extended `RiskReport` with optional provenance fields (additive); added `DataProvenance` import
- `src/lib/scanner/riskAnalyzer.ts` — `analyzeTokenRiskV2` now populates `provenance`, `confidence`, `missingData`

### Unchanged (read-only)
- `src/lib/chain/adapter.ts`
- `src/lib/chain/registry.ts`
- `src/lib/chain/solana/index.ts`
- `src/lib/risk/types.ts`
- `src/lib/subscription/types.ts`
- `src/lib/dex/types.ts`
- `src/lib/scoring.ts`

---

## Notes

- The existing `NormalizedToken` in `src/lib/market/dexscreener.ts` (Solana-specific, used by existing UI) is **not replaced** — `NormalizedToken` in `src/lib/domain/market.ts` is a separate, new type for the intelligence engine layer.
- All `DataProvenance` imports in `src/lib/chain/types.ts` use `import type` to avoid runtime overhead.
- `ChainQualifiedAddress` in `src/lib/domain/identity.ts` complements (not replaces) `AssetId` in `src/lib/chain/types.ts`. Both coexist during the incremental migration.
