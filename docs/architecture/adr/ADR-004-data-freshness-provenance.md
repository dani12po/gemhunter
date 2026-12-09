# ADR-004: Data Freshness and Provenance

| Field | Value |
|---|---|
| **Status** | ACCEPTED |
| **Date** | 2026-12-09 |
| **Deciders** | Engineering lead |

## Context

GEM HUNTER fetches data from DexScreener (cached 5 minutes in-memory) and Solana RPC (no explicit cache). Users have no way to know when the data was last fetched, whether it is fresh, or how confident we are in its accuracy.

This creates a trust problem: a user may act on data that is several minutes old without knowing it.

## Decision

**Every piece of data returned by any service must carry a `DataProvenance` record.**

```typescript
interface DataProvenance {
  providerId: string;        // machine-readable, e.g. 'dexscreener'
  sourceName: string;        // human-readable, e.g. 'DexScreener API'
  fetchedAt: number;         // unix ms — when we fetched from the provider
  observedAt?: number;       // unix ms — when the event happened on-chain
  staleAfterMs: number;      // how long until this data is stale
  freshness: 'fresh' | 'stale' | 'unknown';
  confidence: 'high' | 'medium' | 'low' | 'unknown';
  licenseClass?: 'public' | 'commercial-display' | 'internal-only' | 'unknown';
}
```

Staleness thresholds by source:
- DexScreener market data: 60 seconds
- Solana RPC risk analysis: 300 seconds (5 minutes)
- On-chain entitlement checks: 60 seconds (session-level)

The UI **must** display a freshness indicator whenever data has provenance attached. Display rules:
- `fresh` — show data normally.
- `stale` — show data with a visual warning (amber/yellow).
- `unknown` — show data with a caveat ("last updated: unknown").

Unknown data **stays unknown**. Never infer `safe` from missing data.

## Consequences

**Positive:**
- Users can see when data was last fetched and make informed decisions.
- Stale data is surfaced, not silently served.
- Provider attribution supports licensing and debugging.

**Negative / risks:**
- Each response object is slightly larger (one `DataProvenance` record per data point).
- UI components need to consume and render the freshness field — this is incremental work.

## Implementation notes

- `src/lib/domain/provenance.ts` — canonical types and helpers (`isStale`, `computeFreshness`, `makeProvenance`)
- `src/lib/market/dexscreener.ts` — `fetchPairsBatchWithProvenance`, `fetchLatestPairsWithProvenance`
- `src/lib/scanner/riskAnalyzer.ts` — `analyzeTokenRiskV2` now returns `provenance`, `confidence`, `missingData`
- `src/lib/chain/types.ts` — `RiskReport` now has optional `provenance`, `confidence`, `missingData`
