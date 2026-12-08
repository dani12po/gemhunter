# Chain Support

Derived from `docs/CHAIN_SUPPORT_MATRIX.md` (Phase 04) and the current `src/lib/chain/registry.ts`. Feature status per prompt-pack convention: **implemented / experimental / planned / unsupported**.

## Capability Matrix

| Chain                 | Status                   | Discovery      | Market Data | Risk Analysis | Swap          | Wallet | Notes                                                                                                              |
| --------------------- | ------------------------ | -------------- | ----------- | ------------- | ------------- | ------ | ------------------------------------------------------------------------------------------------------------------ |
| Solana (mainnet-beta) | **implemented / active** | ✅ DexScreener | ✅          | ✅            | ✅ quote only | ✅     | `buildSwap` returns Jupiter quote; `txBase64` always empty by design — the client calls `/api/jupiter/swap` itself |
| Solana (devnet)       | **implemented / active** | ✅             | ✅          | ✅            | ✅ quote only | ✅     | Default network for the whole app                                                                                  |
| Ethereum              | planned                  | ❌             | ❌          | ❌            | ❌            | ❌     | `EvmAdapter` stub — every method throws `UnsupportedCapabilityError`                                               |
| BNB Chain             | planned                  | ❌             | ❌          | ❌            | ❌            | ❌     | EvmAdapter stub                                                                                                    |
| Base                  | planned                  | ❌             | ❌          | ❌            | ❌            | ❌     | EvmAdapter stub                                                                                                    |
| Arbitrum              | planned                  | ❌             | ❌          | ❌            | ❌            | ❌     | EvmAdapter stub                                                                                                    |
| Polygon               | planned                  | ❌             | ❌          | ❌            | ❌            | ❌     | EvmAdapter stub                                                                                                    |
| Avalanche             | planned                  | ❌             | ❌          | ❌            | ❌            | ❌     | EvmAdapter stub                                                                                                    |
| Sui                   | planned                  | ❌             | ❌          | ❌            | ❌            | ❌     | Registry placeholder only, no adapter class                                                                        |
| TON                   | planned                  | ❌             | ❌          | ❌            | ❌            | ❌     | Registry placeholder only                                                                                          |

## Cross-chain

| Capability                | Status                                                                                                           |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Bridge / cross-chain swap | **unsupported** — `bridge.get_quote` and `bridge.simulate` are catalogue stubs that return `NOT_SUPPORTED` (501) |
| EVM swap of any kind      | **unsupported** — swap tools are Solana-only                                                                     |

## Limitations

1. **Solana swap** — the chain adapter's `buildSwap` returns a Jupiter quote only; the unsigned swap transaction is built by the `/api/jupiter/swap` server proxy, then signed in the user's wallet. The adapter never signs.
2. **EVM chains** — all `EvmAdapter` methods throw. A chain only appears in the UI once `supported: true` in the registry, so EVM chains are invisible to users today.
3. **Sui / TON** — no adapter class; registry records are placeholders.
4. **Smart money** — `supportsSmartMoney` is `false` on every chain.
5. **Pool reserves** — `discoverPairs` returns `reserveBase`/`reserveQuote` amounts as `'0'` because the DexScreener token-profiles API does not expose raw reserves.
6. **Burn liquidity** — restricted to Raydium CPMM pools (mint authority must match the known Raydium CPMM program).

## Roadmap

EVM implementation (viem-based) is the next chain phase; Sui/TON follow after that. No dates are committed — see [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md).
