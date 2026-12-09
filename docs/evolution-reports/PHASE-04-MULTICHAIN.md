# PHASE-04: Multichain Adapters

**Branch:** `upgrade/pro-redesign`  
**Completed:** 2026-12-09  
**Status:** ✅ Done

---

## Objective

Implement the Phase 04 multichain foundation: a per-capability status matrix in the chain registry, a read-only EVM adapter via viem, and a capability gate layer for use by API and UI.

---

## What Was Built

### 1. `ChainCapabilityMatrix` in `src/lib/chain/types.ts`

Added `CapabilityStatus` (`'active' | 'partial' | 'planned' | 'disabled'`) and `ChainCapabilityMatrix` — a per-capability status record. Also added `ChainNamespace` and `ChainRegistryEntryV2` types for future migration.

### 2. Registry capability matrices in `src/lib/chain/registry.ts`

Added `capabilityMatrix` field to every `ChainRegistryEntry` and filled in four preset matrices:

| Preset | Chains |
|--------|--------|
| `SOLANA_MAINNET_MATRIX` | All capabilities `'active'` |
| `SOLANA_DEVNET_MATRIX` | DexScreener capabilities `'partial'` |
| `EVM_PARTIAL_MATRIX` | `getNativeBalance` + `getTokenMetadata` = `'partial'`, rest `'planned'` |
| `ALL_PLANNED_MATRIX` | Sui, TON, Avalanche — all `'planned'` |

Added two query functions:
- `getCapabilityStatus(chainId, capability)` — returns the `CapabilityStatus` for one chain+capability pair
- `getChainsWithCapability(capability, minStatus)` — returns all chains where the capability meets a minimum status threshold

### 3. EVM read-only adapter in `src/lib/chain/evm/index.ts`

`EvmAdapter` implements `IChainAdapter`:

- **`getNativeBalance(wallet)`** — calls `viem` `getBalance`. Returns wei as string.
- **`getTokenMetadata(asset)`** — calls `viem` `readContract` for `name()`, `symbol()`, `decimals()`, `totalSupply()` on a standard ERC-20 ABI. Returns `TokenMetadata` with `source: 'on-chain'`.
- All other methods throw `UnsupportedCapabilityError`.

RPC URL resolution order: `NEXT_PUBLIC_EVM_RPC_URL_<chainId>` env var → hardcoded public fallback. User input is never accepted as an RPC URL (SSRF prevention).

Supported chains: Ethereum (1), BNB (56), Base (8453), Arbitrum (42161), Polygon (137), Avalanche (43114).

### 4. Capability gate in `src/lib/chain/capabilityGate.ts`

- **`isCapabilityAvailable(chainId, capability)`** — returns `true` for `'active'` or `'partial'`, `false` otherwise.
- **`assertCapabilityAvailable(chainId, capability)`** — throws `CapabilityUnavailableError` for `'planned'` or `'disabled'`.
- **`CapabilityUnavailableError`** — structured error with `chainId`, `capability`, and `capabilityStatus` fields.

### 5. API route in `src/app/api/market/token/[address]/route.ts`

Added a check at the EVM address branch:
- Calls `isCapabilityAvailable(CHAIN_IDS.EVM_ETHEREUM, 'getTokenMetadata')`.
- Returns HTTP 422 with `CHAIN_NOT_SUPPORTED` for EVM addresses (the endpoint is Solana-only).

---

## Tests Added

| Test file | Tests | Coverage |
|-----------|-------|----------|
| `capabilityGate.test.ts` | 20 | `isCapabilityAvailable`, `assertCapabilityAvailable`, `getChainsWithCapability` |
| `evmAdapter.test.ts` | 29 | `getNativeBalance`, `getTokenMetadata`, all unsupported methods, multi-chain instances |
| `solanaAdapter.test.ts` | 31 | Full regression suite for `SolanaAdapter` — no regressions |

All tests use mocked viem and `@solana/web3.js` — no network calls made.

---

## Fixes Made During Implementation

| Issue | Fix |
|-------|-----|
| `viem` install was incomplete (missing `_types/index.d.ts`) | Re-ran `npm install` to restore all package files |
| `EVM_RPC_CONFIG` typed as `typeof mainnet` instead of `Chain` | Changed type to `import type { Chain } from 'viem'` |
| `vi.mock` factory hoisting bug in both new test files | Used `vi.hoisted()` to declare mock functions before `vi.mock` calls |
| `Connection` and `PublicKey` are constructors — arrow functions in `vi.fn().mockImplementation` fail as constructors | Replaced with plain `function` declarations in mock factory |
| Module-level caches in `SolanaAdapter` cause test interference | Added `__resetCachesForTest()` export; called in `beforeEach` |
| `CapabilityNotSupportedError` unused import in solana test | Removed from import |
| `totalSupply` unused in EVM adapter `getTokenMetadata` | Prefixed with `_` |

---

## Quality Gate Results

```
npx tsc --noEmit   → 0 errors
npm run lint        → 0 errors (89 warnings, all pre-existing `any` usages)
npx vitest run      → 564 tests pass (36 test files)
npm run build       → Compilation + lint pass; pre-rendering fails on /legal/risk
                      and /legal/terms due to pre-existing lucide-react barrel
                      optimization issue (present on the branch before this phase)
git status          → clean (all Phase 04 files committed)
```

### Pre-existing build issue (not introduced by Phase 04)

The `/legal/risk`, `/legal/terms`, and `/app/scanner` pages fail during Next.js static export pre-rendering with:
```
Element type is invalid: expected a string (for built-in components)
or a class/function (for composite components) but got: undefined.
```
This was present before Phase 04 work started (confirmed by `git stash` + `npm run build` reproduction). It is a lucide-react named export barrel optimization issue affecting the marketing pages, unrelated to chain adapter code.

---

## Commits

```
feat(chain): capability matrix per chain in registry
feat(chain): evm adapter read-only viem (getNativeBalance, getTokenMetadata)
feat(chain): capability gate functions
test: chain adapter and capability gate tests
docs: chain support matrix update
```

---

## What Phase 05 Should Do

- Add `discoverPairs` to EVM via DexScreener API (EVM chain filter)
- Implement `getMarketData` for EVM via DexScreener
- Fix the lucide-react barrel optimization issue in marketing pages
- Migrate `ChainRegistryEntry` to `ChainRegistryEntryV2` (consolidate the two types)
- Add `getCapabilityStatus` to the `/api/chains` health endpoint
