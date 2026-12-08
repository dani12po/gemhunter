# Chain Support Matrix

Last updated: Phase 04 — MULTICHAIN_ENGINES

## Support Table

| Chain     | Status  | Discovery | Market Data | Risk Analysis | Swap              | Wallet | Tests | Notes                                                     |
| --------- | ------- | --------- | ----------- | ------------- | ----------------- | ------ | ----- | --------------------------------------------------------- |
| Solana    | active  | ✅        | ✅          | ✅            | ✅ (preview only) | ✅     | ✅    | Jupiter quote only — no /swap call; txBase64 always empty |
| Ethereum  | planned | ❌        | ❌          | ❌            | ❌                | ❌     | ❌    | EvmAdapter stub — Phase 05                                |
| BNB Chain | planned | ❌        | ❌          | ❌            | ❌                | ❌     | ❌    | EvmAdapter stub — Phase 05                                |
| Base      | planned | ❌        | ❌          | ❌            | ❌                | ❌     | ❌    | EvmAdapter stub — Phase 05                                |
| Arbitrum  | planned | ❌        | ❌          | ❌            | ❌                | ❌     | ❌    | EvmAdapter stub — Phase 05                                |
| Polygon   | planned | ❌        | ❌          | ❌            | ❌                | ❌     | ❌    | EvmAdapter stub — Phase 05                                |
| Sui       | planned | ❌        | ❌          | ❌            | ❌                | ❌     | ❌    | No adapter — Phase 06+                                    |
| TON       | planned | ❌        | ❌          | ❌            | ❌                | ❌     | ❌    | No adapter — Phase 06+                                    |
| Avalanche | planned | ❌        | ❌          | ❌            | ❌                | ❌     | ❌    | EvmAdapter stub — Phase 05                                |

## Legend

- ✅ Implemented and tested
- ❌ Not yet implemented
- 🔜 In progress
- **active** — adapter fully implemented, production-ready
- **planned** — stub in place, full implementation in a future phase
- **disabled** — temporarily turned off

## Known Limitations

1. **Solana swap** — `buildSwap` returns a Jupiter quote only. The `txBase64` field is always an empty string by design. Callers must call Jupiter `/swap` themselves with user wallet signing.
2. **EVM chains** — All `EvmAdapter` methods throw `UnsupportedCapabilityError`. They will be implemented in Phase 05 using viem.
3. **Sui / TON** — No adapter class exists yet. Registry entries are placeholder records only. Planned for Phase 06+.
4. **Smart money tracking** — `supportsSmartMoney` is `false` for all chains. Not planned until Phase 07+.
5. **discoverPairs reserves** — Pool reserve amounts (`reserveBase.amountRaw`, `reserveQuote.amountRaw`) are always `'0'` because the DexScreener token-profiles API does not expose raw reserve amounts.
