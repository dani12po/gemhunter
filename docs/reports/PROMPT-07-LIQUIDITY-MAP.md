# PROMPT 07 — Liquidity Monolith Map (T4 prerequisite)

Source: `src/app/(app)/app/liquidity/page.tsx` (1,746 lines at audit time, branch `upgrade/pro-redesign`).
Purpose: complete inventory of state, effects, transaction flows and SDK calls before splitting into
`src/features/liquidity/` modules. Behavior is preserved verbatim; only GH-S12 (lock UI) is removed
per the prompt and errors re-mapped through `src/lib/errors/solana.ts`.

---

## 1. Module-level constants & helpers (lines 1–290)

| Item | Kind | Notes |
|---|---|---|
| `SOL_MINT` | const | wSOL mint |
| `DEVNET_RPC` / `MAINNET_RPC` | const | via `getRpcEndpoint` |
| `NetworkMode`, `TxStatus`, `PageTab` | types | `'devnet'\|'mainnet'`, tx lifecycle, `'add'\|'remove'` |
| `TokenMeta`, `PoolInfo`, `UserPoolPosition`, `DetectedLpPool` | interfaces | mint/token metadata, pool state, user position, scanned pool |
| `isValidSolanaAddress`, `shortAddr`, `copyToClipboard` | helpers | pure |
| `formatAmount(raw, decimals, dp)` | pure | raw → decimal string |
| `toRaw(amount, decimals)` | pure | Decimal.js string → raw BigInt |
| `fetchTokenMeta(mint, conn)` | async | SPL `getMint` for non-SOL; SOL hardcoded |
| `getTokenBalance(conn, wallet, mint, decimals)` | async | `getBalance` for SOL, `getTokenAccountBalance` on ATA otherwise |
| `calcLpReceived(pool, rawA, rawB)` | pure | initial: `sqrt(a*b) - 1000`; else `min(lpA, lpB)` proportional |
| `calcRemoveOutput(pool, lpBurned)` | pure | `lpBurned * reserve / lpSupply` for both sides |
| `scanWalletLpPools(connection, owner, network)` | async (~200 lines) | full wallet LP scan — see §5 |

## 2. Component state (all `useState` in `LiquidityPage`)

| State | Type | Purpose |
|---|---|---|
| `network` | `NetworkMode` | active network (was synced from wallet) |
| `activeTab` | `PageTab` | Add / Remove tab |
| `_isSwapOpen` | boolean | legacy compat, unused (SwapModal global) |
| `selectedDex` | `DexProvider` | fixed `'raydium'` |
| `isLoading` (setter only) | boolean | legacy, unused |
| `mintAInput`, `mintBInput` | string | mint address inputs |
| `tokenA`, `tokenB` | `TokenMeta \| null` | resolved token metadata |
| `loadingA/B`, `errorA/B` (setters unused) | — | dead state |
| `balanceA`, `balanceB` | string | wallet balances (formatted) |
| `amountA`, `amountB` | string | deposit amounts |
| `targetPriceUsd`, `solPrice` | string/number | bidirectional calculator + SOL USD price (Jupiter price API) |
| `feeConfigIndex` | number (0) | fee tier for pool creation |
| `pool` | `PoolInfo \| null` | `findPool` result / selected LP pool sync |
| `checkingPool` (setter unused), `lpPreview` (setter unused) | — | dead state |
| `userPosition` | `UserPoolPosition \| null` | LP position (add tab, via `fetchPosition`) |
| `removePercent`, `removePreview` | number / `{outA,outB}` | removal % + preview |
| `txStatus`, `txMsg`, `txSig`, `errorMsg` | tx lifecycle | status machine + error |
| `detectedPools`, `scanningPools`, `selectedLpPool` | scan state | remove tab |
| `feeEarned` | `{tokenA, tokenB} \| null` | estimated fee earnings |
| `lockMonths`, `lockInfo` | lock state | **removed in refactor (GH-S12)** — controls hidden, `lockLpTokens` guard in `raydium.ts` stays |
| `prefillAddLiquidity` | `{tokenBMint, poolId, poolName} \| null` | prefill from Remove tab "Add" button |
| `toast` + `toastTimerRef` | custom toast | replaced by `sonner` |

## 3. Effects (trigger → action)

1. **wallet network sync** — `walletNetwork` change → `setNetwork('mainnet'|'devnet')`. **Changed in refactor (T6): network now follows the app config (`DEFAULT_NETWORK`); a mismatch Banner is shown instead of silently switching.**
2. **Token A lookup** — `mintAInput` (debounced 400ms) → `fetchTokenMeta`; sets `tokenA`/error.
3. **Token B lookup** — same for `mintBInput`; clears `pool` when empty.
4. **Pool check** — `tokenA.mint + tokenB.mint` (debounced 500ms) → `DEX_ADAPTERS.raydium.findPool` → `pool`.
5. **SOL price** — on mount, Jupiter price API v2 → `solPrice` (default 150).
6. **Balances** — `publicKey`/mints/`txStatus` (debounced 700ms) → `getTokenBalance` for A and B.
7. **LP preview** — `amountA/amountB/pool` → `calcLpReceived` (setter dead in original).
8. **User position (add tab)** — `pool`/`txStatus` (debounced 600ms) → `adapter.fetchPosition` → `userPosition`, `feeEarned` estimate.
9. **Auto-scan** — entering Remove tab with wallet → `scanWalletLpPools` → `detectedPools`, select first.
10. **Prefill consume** — Add tab active + `prefillAddLiquidity` → set `mintAInput=SOL`, `mintBInput=prefill.mint`.
11. **selectedLpPool sync** — on remove tab: maps `selectedLpPool` → `pool`, `tokenA`, `tokenB`, `userPosition`, `feeEarned`.
12. **Remove preview** — `removePercent/userPosition/pool` → `calcRemoveOutput` → `removePreview`.

## 4. Transaction flows

### 4a. Add Liquidity / Create Pool (`handleAddLiquidity`)

1. Guard: connected, `signTransaction`, `tokenA`, `tokenB`, amounts > 0.
2. Balance check `valA > balanceA`, `valB > balanceB` → error.
3. Supply check: `toRaw(amountB) > tokenB.supply` → error.
4. `txStatus='building'`; build config `{connection, publicKey, sendTransaction, signTransaction, mints, decimals, amounts, feeTierIndex, network}`.
5. `pool.exists` ? `executeAddLiquidity(dex, {...config, poolId})` : `executeCreatePool(dex, config)`.
6. Success: `txSig`, `txStatus='success'`, clear amounts, toast.
7. ~~Lock LP block (lockMonths > 0)~~ — removed (GH-S12); `raydium.ts#lockLpTokens` still throws by design.
8. Error: `handleTxError` (now `mapSolanaError`).

### 4b. Remove Liquidity (`handleRemoveLiquidity`)

1. Guard: connected, `signTransaction`, `pool.exists`, `userPosition`.
2. ~~Lock check `lockInfo.lockedUntil`~~ — removed with lock state.
3. `lpToBurn = lpBalanceRaw * removePercent / 100` (BigInt).
4. Config `{..., poolId, lpAmount: lpToBurn.toString()}` → `executeRemoveLiquidity(dex, config)`.
5. Success: `txSig`, toast, re-scan positions.
6. Error: `handleTxError` + toast.

### 4c. Bidirectional calculator (`handleAmountAChange/B/TargetPrice`)

Decimal.js cross-computations between `amountA`, `amountB`, `targetPriceUsd` via `solPrice`.

## 5. SDK / RPC calls inventory

| Call | Where | Notes |
|---|---|---|
| `import('@raydium-io/raydium-sdk-v2')` dynamic | `scanWalletLpPools`, `raydium.ts` | must stay dynamic (SSR) |
| `CpmmPoolInfoLayout.decode` | scan | pool state decode |
| `CREATE_CPMM_POOL_PROGRAM` / `DEVNET_PROGRAM_ID` | scan, findPool | program IDs |
| `connection.getParsedTokenAccountsByOwner` (Token program) | scan | wallet tokens |
| `connection.getMultipleAccountsInfo` (mints, authorities) | scan | batch authority check |
| `connection.getProgramAccounts` + memcmp offset 136 (mintLp) | scan fallback | pool lookup by LP mint |
| `connection.getTokenAccountBalance` (vaultA/B) | scan, balances | reserves |
| `getMint` / `getBalance` / `getAccountInfo` | metadata, balances | |
| `Raydium.load`, `raydium.cpmm.createPool/addLiquidity/withdrawLiquidity` | `raydium.ts` (untouched) | tx building |
| Jupiter price API `api.jup.ag/price/v2` | SOL price | client fetch |

## 6. Extraction seams (as implemented)

| New module | Content |
|---|---|
| `features/liquidity/types.ts` | shared interfaces/types |
| `features/liquidity/utils/math.ts` | `formatAmount`, `toRaw`, `calcLpReceived`, `calcRemoveOutput`, `poolRatio`, `sharePercent`, address helpers |
| `features/liquidity/utils/slippage.ts` | `applySlippage`, `slippagePct` |
| `features/liquidity/scanWalletLpPools.ts` | the wallet LP scan (verbatim) |
| `features/liquidity/hooks/usePool.ts` | mints/tokens/balances/pool lookups (debounced) |
| `features/liquidity/hooks/usePositions.ts` | detected pools, scanning, selected pool, user position, fee earned |
| `features/liquidity/useLiquidityTx.ts` | tx state machine + add/remove actions via `lib/dex` |
| `features/liquidity/PoolPicker.tsx` | detected positions card (remove tab) |
| `features/liquidity/AddLiquidityForm.tsx` | token A/B cards + calculator + summary + lock banner |
| `features/liquidity/RemoveLiquidityForm.tsx` | percent selector + output preview |
| `features/liquidity/PositionsList.tsx` | sidebar position card |
| `features/liquidity/PoolStats.tsx` | DEX info + pool stats sidebar |
| `liquidity/page.tsx` | thin orchestrator: tabs, banners, ?mint= prefill, action buttons |
