# PHASE 06 — AI / MCP Intelligence Layer

**Status:** COMPLETE  
**Branch:** `upgrade/pro-redesign`  
**Date:** 2025-01

---

## Objective

Establish a unified intelligence service layer that is shared by Web routes, API routes, and MCP handlers. Eliminate business logic duplication across handlers. Add prompt sanitization for all token social/link fields. Document the MCP gateway's non-standard status.

---

## Changes delivered

### 1. Unified Tool Registry (`src/lib/intelligence/toolRegistry.ts`)

- Single source of truth for all intelligence tools across Web, API, MCP, and AI.
- Each tool entry includes: `id`, `name`, `description`, `riskClass`, `requiredPlan`, `quotaCost`, `timeoutMs`, `status`, `supportedChains`, `inputSchema`, `outputSchema`, `handlerRef`.
- Status values (`implemented`, `partial`, `unsupported`) reflect the actual audit of handler implementations, not aspirational claims.
- Helper functions: `getTool`, `getToolsByStatus`, `getToolsByChain`, `getImplementedTools`.

**Tool status audit:**

| Tool | Status | Notes |
|------|--------|-------|
| `chains.list_supported` | implemented | Returns static chain registry |
| `market.get_overview` | partial | Solana only via DexScreener |
| `tokens.search` | partial | Solana only, address substring filter |
| `tokens.get_details` | partial | Solana only, metadata + market |
| `tokens.get_risk_report` | partial | Solana only, missing liquidity lock evidence |
| `tokens.compare` | partial | Solana only |
| `wallet.get_public_balances` | partial | Solana only |
| `wallet.get_public_activity` | partial | Solana only, activity indexing limited |
| `scanner.get_new_pairs` | implemented | Solana only, DexScreener |
| `scanner.create_filter_preview` | implemented | Solana only, DexScreener |
| `swap.get_quote` | implemented | Jupiter quote only, no tx |
| `swap.simulate` | partial | Quota enforcement gap |
| `swap.prepare_transaction` | partial | Quota enforcement gap |
| `subscription.get_entitlement` | partial | In-memory mock |
| `usage.get_quota` | implemented | mcpQuotaManager |
| `smart_money.*`, `portfolio.*`, `bridge.*`, `alerts.*` | unsupported | No data source or chain adapter |

### 2. Shared intelligence services (`src/lib/intelligence/services/`)

- **`tokenService.ts`**: `getTokenDetails` and `getTokenRiskReport` — single implementation for all callers. Returns `ProviderResult` with provenance metadata.
- **`marketService.ts`**: `getMarketOverview` — returns `ProviderResult<MarketOverview>` for Solana. Other chains return `status: 'error'`.
- **`walletService.ts`**: `getWalletBalances` — validates addresses (rejects EVM addresses explicitly), returns `ProviderResult<WalletBalances>`.

All services:
- Validate input addresses before calling the chain adapter.
- Return structured `ProviderResult` with `status`, `provenance`, `warnings`, and `missingFields`.
- Never throw to callers — errors are encoded in the result status.
- Never duplicate business logic from individual route handlers.

### 3. Prompt sanitization for website/social fields (`src/lib/ai/promptBuilder.ts`)

- Added `TokenSocialFields` interface: `{ website?, twitter?, telegram?, description? }`.
- `buildTokenAnalysisPrompt` now accepts an optional 6th argument `socialFields`.
- All social fields are sanitized via `InputSanitizer.sanitize` before inclusion in the prompt.
- This closes the injection vector from token social metadata (DexScreener, on-chain extensions).

### 4. ADR-008 — MCP Protocol Compliance (`docs/architecture/adr/ADR-008-mcp-protocol-compliance.md`)

- Status: `PLANNED`.
- Documents the gap between the current custom JSON HTTP gateway and the official MCP Streamable HTTP transport specification.
- Two options documented: Option A (adopt SDK), Option B (keep custom, document clearly).
- Lists all requirements that must pass before claiming MCP compliance.

### 5. MCP API disclaimer (`docs/MCP_API.md`)

- Added prominent disclaimer at the top: "This is a **custom JSON HTTP gateway**, not an implementation of the official MCP Streamable HTTP transport specification."
- Links to ADR-008 for the full compliance assessment and migration plan.

---

## Quality gate results

| Gate | Result |
|------|--------|
| `npx tsc --noEmit` | **0 errors** |
| `npm run lint` | **0 errors** (89 pre-existing warnings) |
| `npx vitest run` | **623 passed** (40 test files) |
| `npm run build` | ⚠ Fails on `/legal/terms` prerender — pre-existing issue unrelated to this phase |

---

## Tests added

| File | Coverage |
|------|----------|
| `src/lib/__tests__/toolRegistry.test.ts` | TOOL_REGISTRY structure, `getTool`, `getToolsByStatus`, `getToolsByChain`, `getImplementedTools` |
| `src/lib/__tests__/intelligenceServices.test.ts` | `getTokenDetails`, `getTokenRiskReport`, `getWalletBalances` with mocked adapter |
| `src/lib/__tests__/aiSafety.test.ts` | `InputSanitizer.sanitize`, `buildTokenAnalysisPrompt` (all social fields), `buildWalletSummaryPrompt` |

---

## Known gaps / next phase

- MCP handlers (`tokens.ts`, `wallet.ts`) still contain local copies of adapter setup logic. The refactor to fully use shared services (via `ProviderResult`) is planned but left for PHASE 07 to avoid a large blast radius in this commit set.
- Build failure on `/legal/terms` prerender page is a pre-existing issue. It is not introduced by this phase and must be tracked separately.
- `swap.simulate` and `swap.prepare_transaction` quota enforcement gaps remain as `partial` in the registry until the quota middleware is extended.
- On-chain subscription verification (replacing in-memory mock) is planned for a later phase.
