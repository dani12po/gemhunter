# Chain Support Matrix

Last updated: Upgrade Pack P08 — QA & Release Gate (2026-12-10)

> **Important:** No EVM chain is marked `active`. EVM capabilities are `partial` or `planned`
> only. Do not advertise EVM support as production-ready. See Known Limitations #1.

## Capability Status Legend

| Symbol | Status  | Meaning                                                              |
| ------ | ------- | -------------------------------------------------------------------- |
| ✅     | active  | Implemented, tested, and production-ready                            |
| ⚠️     | partial | Implemented for limited/read-only scenarios; tests pass              |
| 🔜     | planned | On the roadmap; not yet implemented                                  |
| ❌     | disabled| Intentionally turned off                                             |

---

## Per-Capability Status Matrix

### Solana Mainnet (`solana:mainnet-beta`) — `chainStatus: active`

| Capability         | Status  | Notes                                                             |
| ------------------ | ------- | ----------------------------------------------------------------- |
| getNativeBalance   | ✅ active | Via `@solana/web3.js` RPC                                       |
| getTokenBalances   | ✅ active | Via SPL token accounts                                           |
| getTokenMetadata   | ✅ active | DexScreener + on-chain mint info                                 |
| discoverPairs      | ✅ active | DexScreener token-profiles API                                   |
| getMarketData      | ✅ active | DexScreener latest/dex/tokens                                    |
| getTransaction     | ✅ active | Parsed transaction via RPC                                       |
| buildSwap          | ✅ active | Jupiter quote-only (txBase64 always empty; no /swap call)        |
| getRiskData        | ✅ active | On-chain mint/freeze authority + top-10 holder concentration     |
| simulateTransaction| ✅ active | Via `connection.simulateTransaction`                             |

### Solana Devnet (`solana:devnet`) — `chainStatus: active`

| Capability         | Status    | Notes                                                           |
| ------------------ | --------- | --------------------------------------------------------------- |
| getNativeBalance   | ✅ active  | Via `@solana/web3.js` devnet RPC                               |
| getTokenBalances   | ✅ active  | Via SPL token accounts                                          |
| getTokenMetadata   | ⚠️ partial | DexScreener coverage is sparse on devnet                       |
| discoverPairs      | ⚠️ partial | DexScreener coverage limited on devnet                         |
| getMarketData      | ⚠️ partial | DexScreener coverage limited on devnet                         |
| getTransaction     | ✅ active  | Parsed transaction via devnet RPC                               |
| buildSwap          | ✅ active  | Jupiter quote-only (devnet pool coverage may be limited)       |
| getRiskData        | ✅ active  | On-chain mint/freeze authority + concentration                  |
| simulateTransaction| ✅ active  | Via `connection.simulateTransaction`                            |

### Ethereum (`evm:1`) — `chainStatus: planned`

| Capability         | Status    | Notes                                                           |
| ------------------ | --------- | --------------------------------------------------------------- |
| getNativeBalance   | ⚠️ partial | Implemented via viem `publicClient.getBalance`                 |
| getTokenBalances   | 🔜 planned | Requires viem multicall + ERC-20 `balanceOf`                  |
| getTokenMetadata   | ⚠️ partial | Implemented via viem ERC-20 `name/symbol/decimals/totalSupply` |
| discoverPairs      | 🔜 planned | Will use DexScreener filtered by EVM chainId                   |
| getMarketData      | 🔜 planned | Will use DexScreener                                            |
| getTransaction     | 🔜 planned | Will use viem `getTransactionReceipt`                           |
| buildSwap          | 🔜 planned | Will use 1inch or Paraswap quote API                            |
| getRiskData        | 🔜 planned | Will check ERC-20 `owner`, renouncement, etc.                   |
| simulateTransaction| 🔜 planned | Will use viem `simulateContract`                                |

### BNB Chain (`evm:56`) — `chainStatus: planned`

Same capability matrix as Ethereum above — all EVM chains share `EVM_PARTIAL_MATRIX`.

### Base (`evm:8453`) — `chainStatus: planned`

Same capability matrix as Ethereum above.

### Arbitrum (`evm:42161`) — `chainStatus: planned`

Same capability matrix as Ethereum above.

### Polygon (`evm:137`) — `chainStatus: planned`

Same capability matrix as Ethereum above.

### Avalanche (`evm:43114`) — `chainStatus: planned`

Same capability matrix as Ethereum above.

### Sui (`sui:mainnet`) — `chainStatus: planned`

| Capability         | Status    | Notes                                      |
| ------------------ | --------- | ------------------------------------------ |
| All                | 🔜 planned | No adapter yet; Phase 06+                 |

### TON (`ton:mainnet`) — `chainStatus: planned`

| Capability         | Status    | Notes                                      |
| ------------------ | --------- | ------------------------------------------ |
| All                | 🔜 planned | No adapter yet; Phase 06+                 |

---

## High-Level Summary

| Chain     | Scanner | Swap              | Create Token | Liquidity | Risk           | Balance        |
| --------- | ------- | ----------------- | ------------ | --------- | -------------- | -------------- |
| Solana    | active  | active (quote)    | active       | active    | partial (on-chain) | active     |
| Ethereum  | planned | planned           | planned      | planned   | planned        | partial (viem) |
| BNB/Base/Arb | planned | planned        | planned      | planned   | planned        | partial (viem) |
| Sui       | planned | planned           | planned      | planned   | planned        | planned        |
| TON       | planned | planned           | planned      | planned   | planned        | planned        |

---

## Known Limitations

1. **Solana swap** — `buildSwap` returns a Jupiter quote only. The `txBase64` field is always an empty string by design. Callers must call Jupiter `/swap` themselves with user wallet signing.
2. **EVM getNativeBalance / getTokenMetadata** — These are `partial` (not `active`). They work when an RPC endpoint is configured (env `NEXT_PUBLIC_EVM_RPC_URL_{CHAIN_ID}`) or when the free public fallback RPC is reachable. They are not fully production-tested under load.
3. **EVM all other capabilities** — Throw `UnsupportedCapabilityError`. Will be implemented in Phase 05.
4. **Sui / TON** — No adapter class exists. Registry entries are placeholder records only. Planned for Phase 06+.
5. **Smart money tracking** — `supportsSmartMoney` is `false` for all chains. Not planned until Phase 07+.
6. **discoverPairs reserves** — Pool reserve amounts (`reserveBase.amountRaw`, `reserveQuote.amountRaw`) are always `'0'` because the DexScreener token-profiles API does not expose raw reserve amounts.
7. **EVM chainStatus** — EVM chains remain `status: 'planned'` in the registry even though `getNativeBalance` and `getTokenMetadata` are `partial`. `status: 'active'` requires the full capability surface to be tested.

---

## Capability Gating

The UI, API routes, and MCP layer use `isCapabilityAvailable(chainId, capability)` from `src/lib/chain/capabilityGate.ts` to determine what to show or allow. A capability must be `'active'` or `'partial'` to be considered available.

```typescript
// API route example
if (!isCapabilityAvailable(chainId, 'getTokenMetadata')) {
  return { error: { code: 'CHAIN_NOT_SUPPORTED', capability: 'getTokenMetadata' } };
}
```

The source of truth for capability status is `src/lib/chain/registry.ts` — specifically the `capabilityMatrix` field on each `ChainRegistryEntry`.
