# ADR-001: No Persistent Database

**Status:** Accepted  
**Date:** 2025-01-01  
**Deciders:** GEM HUNTER architecture team

---

## Context

GEM HUNTER is a client-side crypto intelligence platform. We must decide where to store state: user preferences, subscription status, chain data, and application configuration.

Options evaluated:

- PostgreSQL / Supabase (relational, server-side)
- MongoDB / DynamoDB (document, server-side)
- Blockchain-only (on-chain program state)
- Local state only (localStorage + in-memory)

A persistent user database introduces operational overhead (hosting, backups, GDPR compliance, breach risk) and creates a single point of failure. The core value of this platform is chain-sourced intelligence, not curated server-side records.

---

## Decision

GEM HUNTER has **no persistent user database**. Each source of truth is assigned to the medium best suited to it:

| Data type             | Storage                    | Rationale                       |
| --------------------- | -------------------------- | ------------------------------- |
| Subscription status   | On-chain Solana program    | Authoritative; can't be spoofed |
| Chain / market data   | RPC + indexer (read-only)  | Canonical source is the chain   |
| User UI preferences   | `localStorage`             | Low risk; not authoritative     |
| In-flight data        | In-memory + TTL cache      | No persistence needed           |
| Session tokens / JWTs | Memory / HTTP-only cookies | Cleared on session end          |

**What is explicitly forbidden:**

- A SQL or NoSQL user table storing `{ wallet, plan, expiresAt }` server-side.
- Server-side user profiles or identity records linked to wallet addresses.
- Using `localStorage` values as proof of subscription. `localStorage` is advisory only (e.g. UI prefs like dark mode, recently viewed tokens). Any feature gate MUST re-verify on-chain.
- Logging wallet addresses paired with user-identifying information to persistent storage.

---

## Consequences

### Positive

- No database to breach, migrate, back up, or GDPR-delete.
- Subscription verification is trustless and cannot be spoofed server-side.
- Stateless API routes — horizontally scalable with no shared state.
- Reduced infrastructure cost and operational surface.

### Negative

- No cross-device sync for preferences (each browser starts fresh).
- No centralized history (transaction history comes from the chain, not a cache).
- Rate limiting across stateless instances requires a shared counter, which contradicts "no DB". We use per-instance in-memory counters instead, accepting that rate limits reset on restart and are per-process rather than global.
- If the on-chain subscription program is unavailable (RPC outage), features gate closed rather than failing open — users may be locked out temporarily.

---

## Mitigations

| Trade-off                 | Mitigation                                                                                                                                                                        |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No cross-device sync      | Acceptable for a trading tool; users work from one browser. Future: exportable preference JSON.                                                                                   |
| No centralized history    | Render history from on-chain parsed transactions via RPC. Quality depends on RPC archive depth.                                                                                   |
| Per-process rate limits   | Document behavior clearly. If global rate limiting is required (Phase 07+), use a lightweight shared store like Redis only for counters, not user data.                           |
| RPC outage locks features | Cache the last verified entitlement in `localStorage` with a 24-hour TTL and display a warning banner rather than hard-blocking. The cached value is advisory, not authoritative. |

---

## Related ADRs

- ADR-005: on-chain subscription contract design
- ADR-006: MCP auth and quota (stateless token approach)
