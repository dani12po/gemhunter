# Implementation Plan — PROMPT 07: Trading & Token Tools

Branch: `upgrade/pro-redesign`
Prepared: 2026-12-09

---

## Findings from code audit

Before writing steps, the following facts were confirmed by reading every file listed in the prompt:

- **GH-S03 root cause**: `swap/route.ts` currently forwards `feeAccount`/`platformFeeBps` from the client body after validating them — it does NOT derive the ATA server-side. `quote/route.ts` passes `platformFeeBps` from the client query string unchanged to Jupiter. The fix is to strip those client-supplied fields and inject server-derived values.
- **GH-F12 root cause**: `SwapUI.tsx` calls `getParsedTokenAccountsByOwner` once per token in a `for…await` loop (lines 161–175 in `fetchAllBalances`) AND once per selected token (`fetchSingleBalance`). Fix: one call per SPL program.
- **GH-F13 root cause**: `SwapUI.tsx` = 474 lines (64 inline styles), `liquidity/page.tsx` = 1454 lines, `create-token/page.tsx` = 526 lines, `burn-lp/page.tsx` = 525 lines. All must be split.
- **BigInt float parse (SEC-12)**: `create-token/page.tsx` line ~230 uses `BigInt(Math.round(supplyNum)) * 10n ** BigInt(decimalsNum)` — `Math.round(parseFloat(...))` loses precision for large supplies. Fix: pure-string BigInt parsing.
- **Burn LP float (line ~194)**: `BigInt(Math.floor(burnAmount * Math.pow(10, selectedPosition.lpDecimals)))` — float multiplication on large amounts. Fix: BigInt arithmetic.
- **Lock LP (GH-S12)**: `liquidity/page.tsx` has `lockLpTokens` state and UI controls visible despite the guard throwing. Fix: hide controls, show Banner.
- **GH-F11**: `explorerTxUrl` is now centralised in `src/lib/explorer.ts` (fixed in Prompt 02). Create-token still uses it correctly. Only 6 raw usages need to be confirmed gone.
- **Swap page**: `src/app/(app)/app/swap/page.tsx` already exists as a stub (`EmptyState`). Replace with full SwapUI.
- **UI components already exist**: `PageHeader`, `Card`, `Panel`, `Banner`, `AddressChip`, `TxLink`, `NetworkPill`, `Badge`, `Button`, `Dialog` — use them, do not duplicate.
- **Content directory**: `src/content/` exists with `landing.ts`, `scanner.ts`. Add `trade.ts`.
- **Error mapper**: `src/lib/errors/` does not exist — create it.
- **Hooks**: `src/hooks/` exists. Add `useSwapQuote.ts`, `useTokenBalances.ts` there.
- **Features directory**: `src/features/` does not exist — create it for liquidity.
- **Test runner**: `npm test` = `vitest run`. Pattern: `describe/it/expect` in `src/lib/__tests__/*.test.ts`.

---

## Commit sequence

```
fix(fees):        jupiter fee server-side           (T1)
refactor(swap):   split swap components             (T2)
feat(create-token): bigint wizard                  (T3)
refactor(liquidity): feature modules               (T4)
fix(burn-lp):     bigint + confirm dialog           (T5)
feat(ui):         network consistency              (T6)
```

---

## Implementation Plan

- [ ] 1. **Create fee derivation util + server-side fee injection (T1 — GH-S03)**

  Create `src/lib/fees/jupiterFee.ts` with:
  - `FEE_ENABLED_MINTS`: constant array of wSOL, USDC, USDT mint addresses (matches `SOL_MINT`, `USDC_MINT` from `constants.ts` + USDT).
  - `deriveFeeAccount(feeMint: string, feeWallet: string): string | null` — calls `getAssociatedTokenAddressSync(feeMintPK, feeWalletPK)` from `@solana/spl-token`, returns base58 string. Returns `null` if either argument fails `BASE58_RE`.
  - `getFeeParamsForMint(outputMint: string): { feeAccount: string; platformFeeBps: number } | { feesApplied: false }` — reads `PLATFORM_FEE_BPS` from `process.env.PLATFORM_FEE_BPS` (default 50), reads wallet from `NEXT_PUBLIC_PLATFORM_FEE_WALLET`. If mint not in `FEE_ENABLED_MINTS` or wallet not set or ATA derivation returns null → returns `{ feesApplied: false }`.

  Modify `src/app/api/jupiter/quote/route.ts`:
  - Remove acceptance of `platformFeeBps` from query string (strip it, return 400 if value > 1000 as a sanity check on old clients).
  - After validating `outputMint`, call `getFeeParamsForMint(outputMint)`:
    - If fee-enabled: append `platformFeeBps` and `feeAccount` to upstream URL.
    - If not: omit both. Add `feesApplied: false` to response JSON.
  - Return `feesApplied` flag in the response body (augment Jupiter response).

  Modify `src/app/api/jupiter/swap/route.ts`:
  - Remove `feeAccount`/`platformFeeBps` from the accepted client body fields (strip them silently — no 400, to avoid breaking existing clients mid-flight).
  - Derive output mint from `body.quoteResponse` (cast as `{ outputMint?: string }`).
  - Call `getFeeParamsForMint(outputMint)` and inject into `upstreamBody`.
  - Return `feesApplied` flag in response.

  Files: `src/lib/fees/jupiterFee.ts` (new), `src/app/api/jupiter/quote/route.ts`, `src/app/api/jupiter/swap/route.ts`

  Verify: `npm test` — new tests at `src/lib/__tests__/jupiterFee.test.ts` pass:
  - Derive ATA for wSOL/USDC/USDT produces correct base58 (compare against known ATA).
  - Client-supplied `platformFeeBps` in query is stripped — response does not reflect client value.
  - Output mint not in fee-enabled list → response has `feesApplied: false`.
  - `platformFeeBps` env > 1000 → `getFeeParamsForMint` returns `feesApplied: false` with a log warning.

---

- [ ] 2. **Create Solana error mapper (T2 prerequisite)**

  Create `src/lib/errors/solana.ts`:
  - Export `mapSolanaError(err: unknown): string` — maps known error message patterns to user-friendly English strings:
    - `"0x1"` / `"insufficient funds"` → `"Insufficient balance"`
    - `"0x1771"` / `"slippage"` → `"Slippage exceeded — try increasing slippage tolerance"`
    - `"Transaction expired"` / `"blockhash"` → `"Transaction expired — please try again"`
    - `"User rejected"` → `"Transaction cancelled"`
    - `"6000"` / `"6001"` (Raydium codes) → respective messages
    - Fallback: return `err.message` truncated to 120 chars.
  - Export `SOLANA_ERROR_CODES` constant record for testability.

  Create `src/lib/__tests__/solanaErrors.test.ts` covering each pattern.

  Files: `src/lib/errors/solana.ts` (new), `src/lib/__tests__/solanaErrors.test.ts` (new)

  Verify: `npm test` — new tests all pass.

---

- [ ] 3. **Create `src/content/trade.ts` (T2 prerequisite)**

  Create `src/content/trade.ts` exporting a typed `TRADE_CONTENT` object with all user-visible strings for Swap, Create Token, Liquidity, Burn LP:
  - Labels, placeholders, button text, error messages, warnings.
  - Follow pattern from `src/content/scanner.ts` (named exports, English only, no inline strings in components).

  Files: `src/content/trade.ts` (new)

  Verify: `npx tsc --noEmit` — 0 errors.

---

- [ ] 4. **Split SwapUI into hooks + subcomponents (T2 — GH-F12, GH-F13)**

  ### 4a — `src/hooks/useTokenBalances.ts`
  Replaces the N+1 loop in `SwapUI.tsx fetchAllBalances`.
  - Single `getParsedTokenAccountsByOwner` call for `TOKEN_PROGRAM_ID`.
  - Single `getParsedTokenAccountsByOwner` call for `TOKEN_2022_PROGRAM_ID`.
  - Single `connection.getBalance` for SOL.
  - Returns `Record<mint, string>` (formatted) and `Record<mint, bigint>` (raw).
  - Accepts `publicKey | null`, `connection`, `enabled: boolean`.

  ### 4b — `src/hooks/useSwapQuote.ts`
  Extracts quote fetching from `SwapUI.tsx`:
  - Debounce 400 ms (changed from 600 ms per T2 spec).
  - Auto-refresh every 15 s (changed from 30 s per T2 spec); countdown.
  - Uses `@tanstack/react-query` `useQuery` with `refetchInterval: 15_000`.
  - Fetches `/api/jupiter/quote` (server now injects fee — no `platformFeeBps` in client URL).
  - Returns `{ quote, isLoading, isFetching, error, countdown, refetch }`.

  ### 4c — Subcomponents
  Create under `src/components/swap/`:
  - `SwapSettings.tsx` — slippage preset buttons + custom input. Presets: 0.5/1/2/3% (not 0.1%). Custom range 0.05–50%. Warning banner (from `Banner`) when > 3%. Uses `TRADE_CONTENT`. No inline styles.
  - `SwapForm.tsx` — the FROM/TO panels, flip button, token selector buttons, amount input. Accepts `fromToken`, `toToken`, `amount`, `fromBalance`, `toBalance` as props + handlers. No inline styles; uses design tokens via Tailwind.
  - `SwapReview.tsx` — quote detail panel: rate, price impact (amber > 1%, red > 5% using `Badge` with correct color), minimum received, route, platform fee, countdown. Accepts `quote`, `fromToken`, `toToken`, `feesApplied: boolean`. Uses `TRADE_CONTENT`.
  - `SwapStatus.tsx` — tx in-progress and result display. Uses `TxLink` for explorer link. No emoji.

  ### 4d — Refactor `SwapUI.tsx`
  Replace inline logic with the hooks and subcomponents above. Keep `SwapUI.tsx` as the orchestrator < 250 lines. Remove all 64 inline `style={{}}` calls; replace with Tailwind utility classes using design tokens. Remove all emoji from toast messages. Import all strings from `TRADE_CONTENT`.

  ### 4e — Update `src/app/(app)/app/swap/page.tsx`
  Replace stub `EmptyState` with `PageHeader` + `SwapUI` (centered, max-w-lg). Set proper `Metadata`. Remove placeholder copy "phase 07".

  ### 4f — Update `src/components/swap/SwapModal.tsx`
  Replace inline `style={{}}` with Tailwind classes. It already wraps `SwapUI` correctly — keep that, just clean up styling and import `TRADE_CONTENT` for strings.

  Files: `src/hooks/useTokenBalances.ts` (new), `src/hooks/useSwapQuote.ts` (new), `src/components/swap/SwapSettings.tsx` (new), `src/components/swap/SwapForm.tsx` (new), `src/components/swap/SwapReview.tsx` (new), `src/components/swap/SwapStatus.tsx` (new), `src/components/swap/SwapUI.tsx` (refactor), `src/components/swap/SwapModal.tsx` (refactor), `src/app/(app)/app/swap/page.tsx` (refactor), `src/content/trade.ts` (from step 3)

  Verify:
  - `npm test` — `src/lib/__tests__/useTokenBalances.test.ts` new tests pass: single-call assertion on mock connection, correct balance formatting.
  - `npx tsc --noEmit` — 0 errors.
  - `npm run lint` — 0 errors.

---

- [ ] 5. **Update `TokenSelectorModal` (T2)**

  Modify `src/components/swap/TokenSelectorModal.tsx`:
  - Move `fetchTokenByMint` calls behind a `/api/jupiter/token-info` server route (new: `src/app/api/jupiter/token-info/route.ts`) to avoid CORS issues and direct RPC calls from browser. Route accepts `?mint=` with base58 validation, tries Jupiter token list then DexScreener, returns normalized `{ symbol, name, decimals, logoURI, mint }`.
  - Add `@tanstack/react-virtual` virtualization for the token list (the existing list is short but add it for future expansion — only the scroll container needs `useVirtualizer`).
  - Replace inline `style={{}}` with Tailwind classes using design tokens.
  - Remove 🔍 emoji; use `lucide-react` `Search` icon.
  - Explicit loading/empty/error states using `Skeleton`, `EmptyState`, `ErrorState` from `src/components/ui`.

  Files: `src/components/swap/TokenSelectorModal.tsx` (refactor), `src/app/api/jupiter/token-info/route.ts` (new)

  Verify: `npx tsc --noEmit` — 0 errors.

---

- [ ] 6. **Create Token — BigInt wizard (T3 — SEC-12)**

  ### 6a — Pure math util
  Create `src/lib/token/parseSupply.ts`:
  - `parseSupplyToBigInt(supplyStr: string, decimals: number): bigint` — parses decimal string to raw units without float. Algorithm: split on `.`, handle integer + fractional parts as strings, multiply integer part by `10^decimals`, pad/truncate fractional part to `decimals` digits, add. Rejects: scientific notation (`/[eE]/`), negative, > u64 max (`18446744073709551615n`), decimals argument > 9.
  - `formatRawSupply(raw: bigint, decimals: number): string` — inverse.
  - Export `U64_MAX = 18446744073709551615n`.

  Create `src/lib/__tests__/parseSupply.test.ts`:
  - `parseSupplyToBigInt('1', 9)` → `1_000_000_000n`
  - `parseSupplyToBigInt('1000000000', 6)` → `1_000_000_000_000_000n`
  - `parseSupplyToBigInt('1.5', 6)` → `1_500_000n`
  - `parseSupplyToBigInt('18446744073.709551615', 9)` → `18446744073709551615n` (u64 max)
  - Rejects `'1e9'`, `'-1'`, value exceeding u64 max → throws.
  - Roundtrip: `formatRawSupply(parseSupplyToBigInt(x, d), d)` ≈ x.

  ### 6b — Wizard state machine
  Create `src/features/create-token/` directory with:
  - `useCreateTokenWizard.ts` — state: `step: 1 | 2 | 3`, `formData`, `logoFile`, `logoPreview`, `options` (`revokeMint`, `revokeFreeze`, `makeImmutable`), `fees` (computed from pure function). Exports step navigation (`goNext`, `goBack`), handlers.
  - `calculateTokenFees.ts` — pure function: `calculateTokenFees(formData, logoFile, options): { base, optional, security, total }`. Testable without React. Steps from existing logic in `create-token/page.tsx`.
  - `CreateTokenStep1.tsx` — Details form (name, symbol, supply, decimals, description, links, logo). Zod validation inline (no react-hook-form per R8). < 200 lines.
  - `CreateTokenStep2.tsx` — Options (revokeMint, revokeFreeze, makeImmutable toggles + fee breakdown). < 150 lines.
  - `CreateTokenStep3.tsx` — Review & Create: summary, transparent fee breakdown from `calculateTokenFees`, create button. Success state: `AddressChip` for mint + ATA, `TxLink`, buttons "Add Liquidity" (→ `/app/liquidity?mint=…`) and "Open in Scanner" (→ `/app/scanner?q=…`). < 200 lines.

  ### 6c — Refactor `src/app/(app)/app/create-token/page.tsx`
  Replace monolith with wizard shell using `useCreateTokenWizard` + step components. Keep all on-chain tx logic in the page (or move to `useCreateTokenWizard` action), use `parseSupplyToBigInt` instead of `BigInt(Math.round(parseFloat(...)))`. Remove all `alert()` → use `toast` from `sonner`. Remove inline `style={{}}`. Use `PageHeader`. Target < 150 lines for page.tsx.

  Files: `src/lib/token/parseSupply.ts` (new), `src/lib/__tests__/parseSupply.test.ts` (new), `src/features/create-token/useCreateTokenWizard.ts` (new), `src/features/create-token/calculateTokenFees.ts` (new), `src/features/create-token/CreateTokenStep1.tsx` (new), `src/features/create-token/CreateTokenStep2.tsx` (new), `src/features/create-token/CreateTokenStep3.tsx` (new), `src/app/(app)/app/create-token/page.tsx` (refactor)

  Verify:
  - `npm test` — `parseSupply.test.ts` all pass, boundary cases verified.
  - `npx tsc --noEmit` — 0 errors.

---

- [ ] 7. **Write Liquidity Map (T4 prerequisite)**

  Read `src/app/(app)/app/liquidity/page.tsx` **completely** (all 1454 lines). Write `docs/reports/PROMPT-07-LIQUIDITY-MAP.md`:
  - All `useState` variables (32 total): name, type, purpose.
  - All `useEffect` triggers and what they do.
  - Transaction flows: Create Pool, Add Liquidity, Remove Liquidity — each as a numbered step list showing which SDK function is called, which state is set, which UI update happens.
  - SDK calls: which Raydium SDK functions, arguments, return values used.
  - Components referenced within the monolith that can be extracted.
  - Identified seams: which sections can be isolated into sub-modules without behavior change.

  Files: `docs/reports/PROMPT-07-LIQUIDITY-MAP.md` (new)

  Verify: File exists and is complete. `npx tsc --noEmit` still 0 errors (no code changed).

---

- [ ] 8. **Split Liquidity into feature modules (T4 — GH-F13)**

  Based on the map from step 7, create `src/features/liquidity/`:

  - `math.ts` — pure functions extracted from `liquidity/page.tsx`: `calcLpReceived(pool, rawA, rawB): bigint`, `calcRemoveOutput(pool, lpBurned): {outA, outB}`, `formatAmount(raw, decimals, dp)`, `toRaw(amount, decimals): bigint`. These already exist in the page — extract verbatim (no logic change).
  - `slippage.ts` — pure: `applySlippage(amount: bigint, slippageBps: number): bigint`, `slippagePct(bps: number): string`.
  - `usePool.ts` — hook extracting pool lookup + pool state from the monolith: `findPool`, `checkPool`, `pool`, `setPool` state. Uses `src/lib/dex/index.ts`.
  - `usePositions.ts` — hook extracting `scanWalletLpPools`, `detectedPools`, `scanningPools`, `selectedLpPool`.
  - `PoolPicker.tsx` — UI for pool selection (existing JSX from monolith, deduplicated). < 200 lines.
  - `AddLiquidityForm.tsx` — mint inputs, amount inputs, price ratio, fee config, LP preview, submit. < 250 lines.
  - `RemoveLiquidityForm.tsx` — position list, percent slider, output preview, submit. < 250 lines.
  - `PositionsList.tsx` — detected LP pools display. < 150 lines.
  - `PoolStats.tsx` — pool reserves, fee rate, share %, price. < 100 lines.

  Lock LP banner: In `AddLiquidityForm.tsx` (or the liquidity page), replace the lock LP controls with a `Banner` component (variant `info`): `"LP locking is not available yet. An audited escrow program is required."` The `lockLpTokens` guard in `raydium.ts` is NOT touched (guard stays).

  Refactor `src/app/(app)/app/liquidity/page.tsx` to use the feature modules. The page becomes a thin shell < 250 lines orchestrating tabs and delegating to feature components.

  Create `src/lib/__tests__/liquidityMath.test.ts`:
  - `calcLpReceived` initial pool case (lpSupply=0).
  - `calcLpReceived` existing pool, proportional case.
  - `calcRemoveOutput` proportional case.
  - `applySlippage` rounds down.
  - `toRaw` matches Decimal.js result for known values.

  Files: `src/features/liquidity/math.ts`, `src/features/liquidity/slippage.ts`, `src/features/liquidity/usePool.ts`, `src/features/liquidity/usePositions.ts`, `src/features/liquidity/PoolPicker.tsx`, `src/features/liquidity/AddLiquidityForm.tsx`, `src/features/liquidity/RemoveLiquidityForm.tsx`, `src/features/liquidity/PositionsList.tsx`, `src/features/liquidity/PoolStats.tsx`, `src/app/(app)/app/liquidity/page.tsx` (refactor), `src/lib/__tests__/liquidityMath.test.ts` (new)

  Verify:
  - `npm test` — `liquidityMath.test.ts` all pass.
  - `npm run build` — no errors (critical: Raydium dynamic import must be preserved).
  - No file in `src/features/liquidity/` or `src/app/(app)/app/liquidity/` exceeds 250 lines.

---

- [ ] 9. **Burn LP — BigInt fix + typed confirmation dialog (T5)**

  ### 9a — BigInt burn amount
  In `src/app/(app)/app/burn-lp/page.tsx`, replace the float calculation at line ~194:
  ```ts
  // Before (float, loses precision):
  const burnRawAmount = BigInt(Math.floor(burnAmount * Math.pow(10, selectedPosition.lpDecimals)));
  // After (BigInt-safe):
  import { parseSupplyToBigInt } from '@/lib/token/parseSupply';
  const burnRawAmount = parseSupplyToBigInt(burnAmount.toString(), selectedPosition.lpDecimals);
  ```
  Also replace `setBurnAmount((selectedPosition.lpTokenBalance * burnPercentage) / 100)` with BigInt-safe percentage calculation using the raw LP balance when available.

  ### 9b — Typed confirmation dialog
  Replace the `confirmedBurn` checkbox with a Radix Dialog (`src/components/ui/Dialog.tsx` already exists):
  - Dialog title: "Confirm Burn — Irreversible"
  - Lists all items from `BURN_LIQUIDITY_CONFIG.BURN_WARNINGS` as a bulleted list.
  - Shows: LP amount, % of position, "This action cannot be undone."
  - Input field: label "Type BURN to confirm". Burn button disabled until input === `'BURN'` (case-sensitive).
  - On confirm: closes dialog, calls `executeBurnLiquidity()`.
  - Destructive button variant (`variant="destructive"` per existing Button API).

  ### 9c — Remove `alert()` calls
  Replace all `alert()` in `burn-lp/page.tsx` with `toast` from `sonner`.

  ### 9d — Add `TxLink` after success
  In the success result, replace plain `<a href={explorerTxUrl...}>` with `<TxLink sig={...} network={DEFAULT_NETWORK} />` from `src/components/ui/TxLink.tsx`.

  Create `src/lib/__tests__/burnLpBigInt.test.ts`:
  - `parseSupplyToBigInt('123.456789', 9)` → `123456789000n`
  - `parseSupplyToBigInt('0.000001', 6)` → `1n`
  - Float case: `parseSupplyToBigInt('9999999.999999999', 9)` → correct u64-safe value.

  Files: `src/app/(app)/app/burn-lp/page.tsx` (refactor), `src/lib/__tests__/burnLpBigInt.test.ts` (new, reuses `parseSupply`)

  Verify:
  - `npm test` — burn BigInt tests pass.
  - `grep -rn "alert(" src/app/\(app\)/app/burn-lp` → 0.

---

- [ ] 10. **UI Consistency — PageHeader, Banner, NetworkPill (T6)**

  For each of the following pages, verify or add:
  1. `PageHeader` at the top (title, description, optional action slot).
  2. `Card` or `Panel` wrapping content sections (replace raw `<div style={{background...}}`).
  3. Network mismatch banner: add a check using `useWalletNetwork` hook (already exists at `src/hooks/useWalletNetwork.ts`). If wallet's network ≠ app's configured network: show `Banner` with `variant="warning"` and message from `TRADE_CONTENT`. Disable transaction buttons (`disabled` prop on `Button`) when mismatch. Source of truth: `DEFAULT_NETWORK` from `src/lib/network/defaults.ts`.
  4. Mainnet warning: when `IS_MAINNET === true` (from `src/lib/network/defaults.ts`), show `Banner` with `variant="warning"` text: `"You are on mainnet — transactions use real funds."` on swap, create-token, liquidity, burn-lp pages.
  5. `NetworkPill` already in topbar — verify it shows the correct network label. No change needed unless broken.

  Pages to touch: `src/app/(app)/app/swap/page.tsx`, `src/app/(app)/app/create-token/page.tsx`, `src/app/(app)/app/liquidity/page.tsx`, `src/app/(app)/app/burn-lp/page.tsx`.

  Files: All four pages above (targeted additions only — no rewrites of sections already refactored in steps 4–9).

  Verify:
  - `npx tsc --noEmit` — 0 errors.
  - `npm run lint` — 0 errors.
  - `npm run build` — success.

---

## Acceptance Criteria Checklist

| Criterion | Covered by step |
|-----------|----------------|
| Fee derivation tests pass | 1 |
| Client fee override ignored | 1 |
| `parseSupplyToBigInt` boundary tests | 6 |
| `burnRawAmount` BigInt tests | 9 |
| Error mapper tests | 2 |
| `useTokenBalances` single-call assert | 4 |
| Liquidity math util tests | 8 |
| `grep alert( src` → 0 | 6, 9 |
| Inline styles reduced, documented | 4, 6, 8, 9, 10 |
| No file > 400 lines in `src/features/**`, swap components, and app pages | 4, 6, 8 |
| `PageHeader` on all trading pages | 10 |
| Network mismatch banner | 10 |
| Lock LP hidden + Banner | 8 |
| Burn dialog with typed "BURN" | 9 |
| Quality Gate: `tsc`, `lint`, `test`, `build` | each step |

---

## Risk notes

- **Raydium dynamic import**: `liquidity/page.tsx` uses `await import('@raydium-io/raydium-sdk-v2')` to avoid SSR issues. The refactored `usePositions.ts` and `AddLiquidityForm.tsx` must preserve this pattern.
- **Jupiter fee ATA not created**: The plan deliberately does NOT auto-create the ATA with user funds. If ATA is absent (env unconfigured or mint not fee-enabled), `feesApplied: false` is returned. The UI must display "No platform fee for this pair" using the `feesApplied` flag from the quote response.
- **On-chain verification**: Per prompt requirement, if devnet swap cannot be run (Jupiter routes mainnet-only), the report will log `NOT VERIFIED ON-CHAIN` with manual test instructions. This plan does not add devnet swap execution — that is implementation-time work documented in the REPORT.
- **`@tanstack/react-query`**: already in approved dependency list (R8). `@tanstack/react-virtual` also approved. No new packages needed.
- **R4 compliance**: No server-side signing is introduced. `parseFeeParams` only derives an ATA address (pure math) — it does not create the account or sign anything.
