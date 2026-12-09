# ADR-003: Chain Capability Model

| Field | Value |
|---|---|
| **Status** | ACCEPTED |
| **Date** | 2026-12-09 |
| **Deciders** | Engineering lead |

## Context

The chain registry (`src/lib/chain/registry.ts`) contains 10 chains. Only Solana Mainnet and Devnet have working adapters. The other 8 chains are listed as `supported: false` and `status: 'planned'`.

Currently the UI and API have no programmatic way to know which features are available for a given chain. If a feature check is added inconsistently, the UI may show swap buttons for EVM chains that have no adapter.

## Decision

The `ChainRegistry` is **capability-based**. The `CapabilityMap` interface in `src/lib/chain/types.ts` lists all optional capabilities (swap, risk analysis, market data, etc.). Every registry entry declares its capability map explicitly (`null` = not yet determined).

Rule: **UI components must not render a feature for a chain unless `chainHasCapability(chainId, feature)` returns true.**

```typescript
// Good — capability-gated rendering
if (chainHasCapability(selectedChain, 'buildSwap')) {
  return <SwapButton />;
}

// Bad — hardcoded chain check
if (selectedChain === 'solana:mainnet-beta') {
  return <SwapButton />;
}
```

EVM chains and other planned chains remain at `supported: false` and `capabilities: null` until a real adapter with passing tests is available. Stubs must not be promoted to `supported: true`.

## Consequences

**Positive:**
- UI automatically hides unsupported features for new chains added to the registry.
- Capability flags are the single source of truth — no scattered `if (chain === 'solana')` guards.
- Adding a new capability (e.g. `supportsSmartMoney`) requires one registry update per chain, not code changes throughout the app.

**Negative / risks:**
- Developers must remember to check `chainHasCapability` rather than hardcoding chain IDs.
- `capabilities: null` for Solana Devnet is a gap — it should be explicitly set before Devnet features are promoted.

## Implementation notes

- `src/lib/chain/registry.ts` — `ChainRegistryEntry`, `chainHasCapability()`
- `src/lib/chain/types.ts` — `CapabilityMap`
- `src/lib/chain/adapter.ts` — `CapabilityNotSupportedError` thrown when adapter is called for a disabled capability
