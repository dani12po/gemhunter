# Phase 04 — MULTICHAIN_ENGINES Report

## Summary of Changes

### Files Modified

| File                              | Change                                                                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/chain/registry.ts`       | Added `status`, `supportsDiscover`, `supportsSwap`, `supportsRiskAnalysis`, `supportsSmartMoney` to `ChainRegistryEntry`. Updated all 10 chain entries. |
| `src/lib/chain/adapter.ts`        | Added `ChainAdapterError` and `CircuitOpenError` error classes.                                                                                         |
| `src/lib/chain/solana/index.ts`   | Full implementation of `SolanaAdapter` — all 9 `IChainAdapter` methods implemented. Circuit breaker, retry, timeout.                                    |
| `src/lib/scoring.ts`              | Added `ScoreResult` interface, `calculateOpportunityScore`, `calculateRiskScore`. Existing exports unchanged.                                           |
| `src/lib/scanner/riskAnalyzer.ts` | Added `analyzeTokenRiskV2`, `checkMintAuthority`. Existing `analyzeTokenRisk` preserved via re-export alias.                                            |
| `src/lib/dex/index.ts`            | Added `DataValidationError`, `normalizeMarketData`, `batchFetchPairs`. Existing exports unchanged.                                                      |

### Files Created

| File                                            | Description                                                                                  |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `src/lib/chain/evm/index.ts`                    | `EvmAdapter` stub — all methods throw `UnsupportedCapabilityError`. Factory `getEvmAdapter`. |
| `vitest.config.ts`                              | Vitest test runner config (node environment, globals).                                       |
| `src/lib/__tests__/scoring.test.ts`             | 9 unit tests for `calculateOpportunityScore` and `calculateRiskScore`.                       |
| `src/lib/__tests__/riskAnalyzer.test.ts`        | 8 unit tests for `analyzeTokenRiskV2` and `checkMintAuthority` with mocked `getMint`.        |
| `src/lib/__tests__/normalizeMarketData.test.ts` | 7 unit tests for `normalizeMarketData` and `DataValidationError`.                            |
| `docs/CHAIN_SUPPORT_MATRIX.md`                  | Chain capability table with ✅/❌ per feature.                                               |
| `docs/reports/PHASE-04-MULTICHAIN.md`           | This file.                                                                                   |

---

## Provider Inventory

| Provider                | Usage                                              | Endpoints                                                                               |
| ----------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------- |
| DexScreener             | Token discovery, market data, token metadata       | `token-profiles/latest/v1`, `latest/dex/tokens/{address}`, `tokens/v1/solana/{address}` |
| Jupiter                 | Swap quotes (read-only)                            | `quote-api.jup.ag/v6/quote`                                                             |
| Solana mainnet-beta RPC | Native/token balances, transactions, risk analysis | `api.mainnet-beta.solana.com`                                                           |
| Solana devnet RPC       | Same as mainnet, devnet adapter                    | `api.devnet.solana.com`                                                                 |

---

## Adapter Status

| Adapter         | Status            | Methods                     | Notes                                                    |
| --------------- | ----------------- | --------------------------- | -------------------------------------------------------- |
| `SolanaAdapter` | Fully implemented | All 9 IChainAdapter methods | Circuit breaker + retry on DexScreener and Jupiter calls |
| `EvmAdapter`    | Stub              | All 9 methods throw         | Phase 05 will implement with viem                        |
| Sui             | None              | —                           | Phase 06+                                                |
| TON             | None              | —                           | Phase 06+                                                |

---

## Circuit Breaker Configuration

Two circuit breaker states are used in `SolanaAdapter`:

- **`_dexState`** — guards all DexScreener API calls
- **`_jupState`** — guards all Jupiter API calls

Both follow the same policy:

- **5 consecutive failures** → circuit opens (rejects immediately with `CircuitOpenError`)
- **30 s cooldown** → half-open (one attempt allowed through to test recovery)
- **429 rate-limit** → exponential backoff (`2^attempt * 500ms`, up to 2 retries)
- **5xx server error** → 1 s delay, up to 2 retries, failures counted toward threshold

---

## Known Limitations

1. **`discoverPairs` reserves**: `reserveBase.amountRaw` and `reserveQuote.amountRaw` are always `'0'`. The DexScreener token-profiles API returns metadata only, not raw pool reserves. Callers needing reserves should fetch individual pair data.

2. **`simulateTransaction` fee estimate**: Uses a static value of `5000` lamports. The accurate fee requires `getFeeForMessage` with a fresh blockhash, which may be stale by the time the transaction is submitted. The static estimate is intentional.

3. **`top10HolderPercent` integer division**: Computed as `(top10Sum * 100n) / supply` using bigint integer division. This loses precision for small percentages (e.g., 3 out of 1000 tokens → 0, not 0.3). Documented in `riskAnalyzer.ts`.

4. **`buildSwap` empty txBase64**: Returns `txBase64: ''` by design. The Jupiter `/swap` endpoint requires user wallet signing and must be called by the client. This adapter only provides the quote.

5. **Smart money tracking**: `supportsSmartMoney: false` for all chains. No implementation planned until Phase 07.

6. **`getTokenMetadata` chain encoding**: DexScreener URL uses `'solana'` as the chain segment, not the branded `ChainId` (`solana:mainnet-beta`). The URL construction uses a hardcoded `'solana'` string to match DexScreener's API path format.

---

## Build and Test Results

```
$ node node_modules/typescript/bin/tsc --noEmit
# 0 errors (exit code 0)

$ npx vitest run src/lib/__tests__/
 ✓ src/lib/__tests__/scoring.test.ts (9 tests)
 ✓ src/lib/__tests__/riskAnalyzer.test.ts (8 tests)
 ✓ src/lib/__tests__/normalizeMarketData.test.ts (7 tests)

 Test Files  3 passed (3)
      Tests  24 passed (24)
   Duration  ~18s

$ npm run build
✓ Compiled successfully
✓ Linting and checking validity of types
✓ Generating static pages (10/10)
# Exit code 0
```

Warnings in build output (all from pre-existing third-party packages — ox/viem/WalletConnect, unrelated to Phase 04):

- `Critical dependency: the request of a dependency is an expression` from `ox/_esm/tempo`
- `Browserslist: caniuse-lite is outdated`
