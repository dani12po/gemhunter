# ADR-002: Provider Adapter Contracts

| Field | Value |
|---|---|
| **Status** | ACCEPTED |
| **Date** | 2026-12-09 |
| **Deciders** | Engineering lead |

## Context

DexScreener is currently the only market data provider. The raw provider responses are consumed directly in `src/lib/market/dexscreener.ts` and in several API route handlers. There is no normalization layer, so:

- Consumers are coupled to DexScreener's response schema.
- Adding a second provider (e.g. Birdeye, CoinGecko) would require modifying every consumer.
- There is no consistent way to report data freshness or partial results.

## Decision

Every provider must implement a **ProviderAdapter** pattern: it accepts typed query parameters and returns `ProviderResult<T>` as defined in `src/lib/domain/provenance.ts`.

```typescript
// Every provider adapter wraps its output in ProviderResult<T>
interface ProviderResult<T> {
  data: T | null;
  provenance: DataProvenance[];
  warnings: string[];
  missingFields: string[];
  status: 'ok' | 'partial' | 'unavailable' | 'error';
}
```

New provenance-wrapped functions in `src/lib/market/dexscreener.ts`:
- `fetchPairsBatchWithProvenance` — returns `ProviderResult<NormalizedMarketSnapshot[]>`.
- `fetchLatestPairsWithProvenance` — returns `ProviderResult<NormalizedMarketSnapshot[]>`.

The original `fetchPairsBatch` and `fetchLatestProfiles` functions remain unchanged (backward-compatible).

New provider adapters for other data sources follow the same pattern and return the same `NormalizedMarketSnapshot` / `NormalizedToken` types from `src/lib/domain/market.ts`.

## Consequences

**Positive:**
- DexScreener can be replaced or supplemented without changing consumers.
- Consumers always receive consistent output regardless of which provider served the data.
- Partial and stale states are explicit in every response.

**Negative / risks:**
- Wrapping adds a small per-call overhead (one object allocation per batch).
- Provider-specific fields (e.g. DexScreener boost amount) must be mapped to generic fields or carried in a provider-specific extension, which may lose fidelity.

## References

- `src/lib/domain/provenance.ts` — `DataProvenance`, `ProviderResult<T>`
- `src/lib/domain/market.ts` — `NormalizedMarketSnapshot`, `NormalizedToken`
- `src/lib/market/dexscreener.ts` — provenance-wrapped helpers
