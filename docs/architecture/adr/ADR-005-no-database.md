# ADR-005: No Persistent Database

| Field | Value |
|---|---|
| **Status** | ACCEPTED |
| **Date** | 2026-12-09 |
| **Deciders** | Product owner |

## Context

Adding a persistent database (PostgreSQL, MongoDB, Redis as a primary store) introduces:
- Operational cost (even managed services have minimum billing).
- Data migration risk on schema changes.
- Stateful infrastructure incompatible with the zero-cost-first mandate.
- GDPR/privacy obligations for user data at rest.

## Decision

GEM HUNTER **does not use a persistent SQL or NoSQL database** for user data, quota, or history.

Storage allocation by concern:

| Concern | Storage | Notes |
|---|---|---|
| User preferences (theme, watchlist) | Browser `localStorage` | Never used as identity or quota source of truth |
| Market/risk data cache | In-memory LRU (server-side) | Per-instance; acceptable inconsistency across Vercel pods |
| Rate limit / quota (session) | In-memory `Map` (server-side) | Per-instance; known limitation (see KNOWN_LIMITATIONS #25) |
| Quota (global strict) | On-chain (future) | Requires canonical chain decision — see ADR-006 |
| Subscription entitlement | Blockchain + in-memory cache | On-chain is source of truth; cache TTL 60s |
| Session state | Stateless JWT / wallet proof | No server-side session storage |

## Consequences

**Positive:**
- Zero infrastructure cost during early phases.
- No data migration risk.
- Stateless Vercel Functions work correctly.

**Negative / risks:**
- In-memory caches are not shared across Vercel instances — quota enforcement is per-instance (best-effort on free tier).
- Cross-device preference sync is not available without a user-managed export/import.
- Scan history is not persisted — users lose history on page refresh unless the UI saves to `localStorage`.

## Known limitations

- KNOWN_LIMITATION #25: In-memory per-instance AI quota (`src/lib/ai/rateLimiter.ts`) is not globally consistent.
- KNOWN_LIMITATION #26: Subscription verification is mock (`src/lib/subscription/verifier.ts`) — requires on-chain implementation.

## References

- `src/lib/ai/rateLimiter.ts`
- `src/lib/subscription/verifier.ts`
- `docs/KNOWN_LIMITATIONS.md` #25, #26
