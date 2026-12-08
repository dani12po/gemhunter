# PHASE 02 — PRODUCT & SYSTEM ARCHITECTURE: Completion Report

**Phase:** 02  
**Prompt:** PRODUCT_ARCHITECTURE  
**Date:** 2025-01-01  
**Status:** DONE

---

## 1. What Was Done

This phase delivered two categories of work: security fixes for the six fund-loss and high-severity findings from Phase 01, and architecture skeleton files establishing the multi-chain adapter pattern and domain types.

### Task 1 — Security Fixes (6 fixes applied to production code)

| Fix   | File                                         | Description                                                                                           |
| ----- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Fix 1 | `src/app/burn-liquidity/page.tsx`            | Real LP token check, lpDecimals from getMint, removed createMockLPToken, removed unused imports       |
| Fix 2 | `src/lib/dex/raydium.ts`                     | lockLpTokens replaced with guard that throws informative error                                        |
| Fix 3 | `src/app/api/upload/route.ts`                | MIME validation, rate limit (10 req/60s), 500KB size limit, 10s AbortController timeout               |
| Fix 4 | `src/components/swap/SwapUI.tsx`             | useEffect resolves real decimals via getMint for initialToToken                                       |
| Fix 5 | `src/components/swap/TokenSelectorModal.tsx` | DexScreener and last-resort fallbacks fetch real decimals via Solana RPC; default changed from 6 to 9 |
| Fix 6 | `src/lib/network/defaults.ts`                | Created — network defaults to devnet, mainnet requires validated env opt-in                           |

### Task 2 — Skeleton Code Files (6 new files)

| File                               | Purpose                                                                                                                                            |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/chain/types.ts`           | Normalized domain types (ChainId, AssetId, TokenMetadata, MarketSnapshot, PairInfo, SwapQuote, RiskReport, SubscriptionEntitlement, CapabilityMap) |
| `src/lib/chain/adapter.ts`         | IChainAdapter interface + CapabilityNotSupportedError                                                                                              |
| `src/lib/chain/solana/index.ts`    | SolanaAdapter stub — all methods throw "not yet implemented"                                                                                       |
| `src/lib/chain/registry.ts`        | ChainRegistry with all 10 planned chains, getChain/getSupportedChains/chainHasCapability helpers                                                   |
| `src/lib/risk/types.ts`            | Re-exports RiskFinding/RiskReport/RiskSeverity; adds aggregateSeverity and scoreFromFindings                                                       |
| `src/lib/subscription/verifier.ts` | SubscriptionVerifier stub with TTL cache; always returns free tier pending Phase 06                                                                |

### Task 3 — Documentation (9 new files)

| File                                         | Description                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `docs/ADRs/ADR-001-no-database.md`           | No persistent user database — sources of truth, forbidden patterns, mitigations             |
| `docs/ADRs/ADR-002-chain-adapters.md`        | IChainAdapter interface, ChainId format, SDK choices, rollout gating                        |
| `docs/ADRs/ADR-003-market-data-providers.md` | DexScreener primary, Jupiter secondary, staleness policy, rate limit mitigations            |
| `docs/ADRs/ADR-004-ai-inference.md`          | Local inference only, evidence-grounded outputs, quota by plan                              |
| `docs/ADRs/ADR-005-subscription-contract.md` | On-chain Solana program, plans/pricing, no auto-renewal, verification flow                  |
| `docs/ADRs/ADR-006-mcp-auth-quota.md`        | Signed JWT + on-chain subscription, quota per plan, stateless design                        |
| `docs/ADRs/ADR-007-security-boundaries.md`   | Core invariants, all Phase 01 findings with fix status, open tasks                          |
| `docs/ARCHITECTURE.md`                       | Full architecture document with Mermaid diagrams, module table, layer descriptions, roadmap |
| `docs/reports/PHASE-02-ARCHITECTURE.md`      | This file                                                                                   |

---

## 2. Security Fixes — Before / After

### Fix 1: isLPToken (burn-liquidity/page.tsx)

**Before:**

```typescript
const isLPToken = async (_mint: PublicKey, _decimals: number): Promise<boolean> => {
  return true; // ALL tokens treated as LP tokens
};
```

**After:**

```typescript
const isLPToken = async (
  _mint: PublicKey,
  mintInfo: Awaited<ReturnType<typeof getMint>>,
): Promise<boolean> => {
  const authority = mintInfo.mintAuthority?.toString();
  if (!authority) return false;
  return authority === RAYDIUM_CPMM_MAINNET || authority === RAYDIUM_CPMM_DEVNET;
};
```

Also: `burnRawAmount` now uses `selectedPosition.lpDecimals` (from `getMint`) instead of hardcoded `6`. The `createMockLPToken` function and its button are removed. Unused imports (`Keypair`, `createInitializeMintInstruction`, `getMintLen`, `createAssociatedTokenAccountInstruction`, `createMintToInstruction`) are removed.

### Fix 2: lockLpTokens (raydium.ts)

**Before:** Sent LP tokens to a PDA derived from `SystemProgram.programId`. No program exists at that address to accept or return the tokens — permanent lock with no recovery path.

**After:** Method throws immediately:

```
lockLpTokens is not available: the escrow program has not been deployed.
LP tokens would be permanently unrecoverable with the current implementation.
This feature is blocked until a verified lock program is integrated.
```

### Fix 3: /api/upload (route.ts)

**Before:** No MIME check, no rate limit, no timeout, no size limit, `error: any`.

**After:**

- Rate limiter: 10 requests per 60-second window per IP (from `x-forwarded-for`, `x-real-ip`, or fallback `'unknown'`)
- MIME allowlist: `image/jpeg`, `image/png`, `image/gif`, `image/webp`
- Size limit: 500 KB (512,000 bytes)
- Both Pinata fetches wrapped in `AbortController` with 10-second timeout
- `error: any` replaced with `error: unknown`

### Fix 4: SwapUI.tsx — decimals for initialToToken

**Before:** `decimals: 6` hardcoded in `initialTo` object.

**After:** `decimals: 6` kept as initial value only. A `useEffect` runs when `initialToToken` or `connection` changes, calls `getMint`, and updates `toToken.decimals` with the real on-chain value.

### Fix 5: TokenSelectorModal.tsx — decimals fallback

**Before:** DexScreener path returned `decimals: 6`. Last-resort fallback returned `decimals: 6`. Jupiter path used `data.decimals ?? 6`.

**After:**

- Jupiter path: `data.decimals ?? 9`
- DexScreener path: attempts `getAccountInfo (jsonParsed)` Solana RPC call; on success uses `parsedDecimals`, on failure defaults to `9`
- Last-resort: same RPC attempt before `decimals: 9` default
- Final default changed from `6` to `9` (Solana native decimals — safer direction for high-decimal tokens)

### Fix 6: network/defaults.ts

**Before:** Code throughout the app read `process.env.NEXT_PUBLIC_NETWORK` without validation. Empty or misspelled values could resolve to mainnet or throw.

**After:** `resolveNetwork()` validates against an allowlist `['devnet', 'mainnet-beta']`. Any other value silently falls back to `'devnet'`. `IS_MAINNET` boolean and `getRpcEndpoint()` helper provided. `getRpcEndpoint('mainnet-beta')` warns (does not throw) if `NEXT_PUBLIC_MAINNET_RPC_URL` is not set, using public RPC as fallback.

---

## 3. Architecture Decisions Made

Decisions recorded as ADRs:

- **ADR-001:** No persistent user database. Blockchain for subscription, RPC for chain data, localStorage for preferences only.
- **ADR-002:** IChainAdapter interface + CapabilityMap + ChainId branding for multi-chain support.
- **ADR-003:** DexScreener primary, Jupiter secondary, Solana RPC tertiary for market data. Staleness policy via `maxStaleMs`.
- **ADR-004:** Local inference only for AI, evidence-grounded outputs, quota by subscription plan.
- **ADR-005:** On-chain Solana program for subscription, no auto-renewal, localStorage never used as proof.
- **ADR-006:** Signed short-lived JWT tied to on-chain subscription for MCP auth, stateless quota enforcement.
- **ADR-007:** Security boundaries — core invariants, Phase 01 finding status, open tasks for Phase 03+.

---

## 4. Files Created or Modified

### Modified (security fixes)

- `src/app/burn-liquidity/page.tsx`
- `src/lib/dex/raydium.ts`
- `src/app/api/upload/route.ts`
- `src/components/swap/SwapUI.tsx`
- `src/components/swap/TokenSelectorModal.tsx`

### Created (new files)

- `src/lib/network/defaults.ts`
- `src/lib/chain/types.ts`
- `src/lib/chain/adapter.ts`
- `src/lib/chain/solana/index.ts`
- `src/lib/chain/registry.ts`
- `src/lib/risk/types.ts`
- `src/lib/subscription/verifier.ts`
- `docs/ADRs/ADR-001-no-database.md`
- `docs/ADRs/ADR-002-chain-adapters.md`
- `docs/ADRs/ADR-003-market-data-providers.md`
- `docs/ADRs/ADR-004-ai-inference.md`
- `docs/ADRs/ADR-005-subscription-contract.md`
- `docs/ADRs/ADR-006-mcp-auth-quota.md`
- `docs/ADRs/ADR-007-security-boundaries.md`
- `docs/ARCHITECTURE.md`
- `docs/reports/PHASE-02-ARCHITECTURE.md`

---

## 5. Verification Results

### `node node_modules/typescript/bin/tsc --noEmit`

```
(no output)
Exit code: 0
```

**Result: PASS. Zero TypeScript errors.**

### `npm run build`

```
> solana-gem-hunter@1.0.0 build
> next build

  ▲ Next.js 14.2.35
   Creating an optimized production build ...

 ⚠ Compiled with warnings
./node_modules/ox/_esm/tempo/internal/virtualMasterPool.js
Critical dependency: the request of a dependency is an expression
[...trace through @walletconnect/solana-adapter → @solana/wallet-adapter-wallets → SolanaProvider.tsx]

NOTE: This warning is a pre-existing third-party dependency issue in @walletconnect/solana-adapter,
not introduced by Phase 02 changes. It was present before this phase.

 ✓ Compiled successfully
 ✓ Linting and checking validity of types
 ✓ Collecting page data
 ✓ Generating static pages (9/9)
 ✓ Collecting build traces
 ✓ Finalizing page optimization

Route (app)                              Size     First Load JS
┌ ○ /                                    260 B           211 kB
├ ○ /_not-found                          876 B          88.5 kB
├ ƒ /api/upload                          0 B                0 B
├ ○ /burn-liquidity                      5.03 kB         206 kB
├ ○ /create-token                        75.3 kB         276 kB
├ ○ /dashboard/scanner                   184 B           211 kB
└ ○ /liquidity                           184 kB          385 kB
+ First Load JS shared by all            87.7 kB

Exit code: 0
```

**Result: PASS. Build succeeds. The only warnings are pre-existing third-party dependency issues in `@walletconnect/solana-adapter` (present before Phase 02), not introduced by this phase.**

---

## 6. Known Limitations and Next Steps

### Limitations

- `SolanaAdapter` is a stub — all methods throw "not yet implemented". Full implementation is Phase 04.
- `SubscriptionVerifier` always returns `plan: 'free'` — full implementation is Phase 06.
- `network/defaults.ts` is created but existing code that reads `NEXT_PUBLIC_NETWORK` directly has not been migrated. Migration is a Phase 03/04 task.
- Jupiter API key is still `NEXT_PUBLIC_JUPITER_API_KEY` (exposed in client bundle). Moving it server-side is a Phase 03/04 task (requires creating `/api/jupiter/quote` and `/api/jupiter/swap` proxy routes).
- CSP headers are not yet added to `next.config.js` (Phase 03 task).
- 134 npm vulnerabilities from Phase 01 audit are not addressed yet (Phase 03 task).

### Next Steps (Phase 03: UI_UX_REDESIGN)

1. Design system (color tokens, typography, component library)
2. CSP headers in `next.config.js`
3. npm vulnerability overrides for critical CVEs
4. Jupiter API key moved to server-side proxy routes
5. Migrate existing `NEXT_PUBLIC_NETWORK` reads to use `DEFAULT_NETWORK` from `src/lib/network/defaults.ts`
