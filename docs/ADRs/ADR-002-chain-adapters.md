# ADR-002: Chain Adapter Interface

**Status:** Accepted  
**Date:** 2025-01-01  
**Deciders:** GEM HUNTER architecture team

---

## Context

GEM HUNTER is Solana-first today but the product roadmap targets 9 additional chains (Ethereum, BNB, Base, Arbitrum, Polygon, Sui, TON, Avalanche). Without a common interface, adding each chain requires scattered changes across the UI, data layer, and API routes. Existing code calls Raydium and Jupiter SDKs directly, with no abstraction between the product layer and the provider layer.

We need to decide how to structure multi-chain support before the data layer refactor in Phase 04.

---

## Decision

Every chain is accessed through a common `IChainAdapter` interface (`src/lib/chain/adapter.ts`). Each method maps to one capability (e.g. `getNativeBalance`, `buildSwap`). Adapters declare which capabilities they support via `getCapabilities()` returning a `CapabilityMap`. Callers that try to use an unsupported capability get a `CapabilityNotSupportedError` immediately rather than a silent wrong result.

**Chain ID format:** `"<namespace>:<id>"` where namespace is `solana`, `evm`, `sui`, or `ton`, and id is the network identifier or EVM chain ID integer. Examples: `"solana:mainnet-beta"`, `"evm:1"`, `"evm:8453"`.

**SDK choices by namespace:**

- Solana: `@solana/web3.js` + `@solana/spl-token` + Raydium SDK + Jupiter API
- EVM: Viem + Wagmi (Phase 02+)
- Sui: `@mysten/sui.js` (Phase 07+)
- TON: `@ton/core` (Phase 08+)

**Rollout gating:** A chain is not advertised in the UI until its adapter passes integration tests and is flagged `supported: true` in the chain registry (`src/lib/chain/registry.ts`). The registry is the single source of truth for which chains are live.

---

## Consequences

### Positive

- New chains require only a new class implementing `IChainAdapter`. No changes to UI components.
- Capability flags prevent silent failures — the UI can query `chainHasCapability(id, 'buildSwap')` before showing a swap button.
- ChainId type is branded (`string & { __brand: 'ChainId' }`), so accidental string confusion is a compile-time error.
- The registry controls rollout — a chain can be declared in code but hidden until its adapter is production-ready.

### Negative

- EVM does not mean identical data coverage. DexScreener covers more pairs on some chains than others. Each EVM chain adapter must be validated against its own data sources — a generic EVM adapter is not sufficient.
- Interface methods are coarse-grained. Some providers have capabilities that don't map cleanly (e.g. Jupiter's route optimization). Adapters may need provider-specific extension methods for advanced use cases.
- Phase 04 requires a migration of existing Solana code (Raydium, Jupiter, scanner) to route through the adapter, which is a non-trivial refactor.

---

## EVM caveat

Each EVM chain has its own DEX ecosystem and data provider coverage. Declaring a chain as `supported` requires:

1. A working `IChainAdapter` implementation for that chain.
2. Verified data sources (DexScreener, Moralis, or chain-specific indexer).
3. Integration tests covering at least `getNativeBalance`, `getTokenMetadata`, and `getMarketData`.

The existence of a chain in `CHAIN_IDS` does not imply it is supported — it only reserves the identifier.

---

## Related ADRs

- ADR-003: market data providers
- ADR-004: AI inference (chains in context)
