# ADR-006: Canonical Global Quota Ledger

| Field | Value |
|---|---|
| **Status** | **OPEN — requires owner decision** |
| **Date** | 2026-12-09 |
| **Deciders** | Product owner (pending) |

## Context

AI and MCP quota are currently tracked in separate in-memory Maps on each Vercel instance. This means:

1. A user on two simultaneous requests hitting different Vercel pods can exceed their quota.
2. MCP and Web quota counters are not shared — a user could exhaust quota via MCP while Web shows quota remaining.
3. Quota resets on pod restart, which is unpredictable on Vercel.

A globally consistent quota ledger is needed for strict enforcement at any tier above free.

## Decision

**PENDING.** The owner must select one of the following options before this ADR can be closed.

### Option A: Upstash Redis as quota ledger

- Use Upstash Redis (serverless, pay-per-request, free tier available).
- Atomic INCR + TTL per wallet/IP key.
- Consistent across Vercel instances.
- **Cost:** ~$0 for free tier, ~$0.2/100K requests at pro tier.
- **Dependency:** Upstash account; not zero-external-service.

### Option B: On-chain counter on Solana

- Increment a PDA counter on each AI call; deduct from on-chain quota balance.
- Globally consistent; no external service.
- **Cost:** Transaction fee per AI call (~0.000005 SOL ≈ <$0.001).
- **Complexity:** Requires Solana program deployment; latency per call (+50–200ms).
- **Dependency:** Canonical chain decision (this ADR depends on a chain being chosen as the quota ledger chain).

### Option C: Accept inconsistency on free tier

- Keep current in-memory Maps.
- Document the inconsistency clearly (already in KNOWN_LIMITATIONS #25).
- Paid tiers (Pro, Elite) get a stricter ledger when implemented.
- **Cost:** Zero.
- **Risk:** Free-tier users can exceed quota by factor of (number of Vercel pods).

## Open questions for owner

1. Is strict quota enforcement required at launch, or is best-effort acceptable for the free tier?
2. Is Upstash (or another external service) acceptable within the zero-cost-first mandate?
3. If on-chain, which chain is the canonical quota ledger chain?

## Consequences (deferred until decision)

The chosen option will determine:
- Whether `src/lib/ai/rateLimiter.ts` is rewritten or remains as-is.
- Whether MCP and Web share a quota store.
- The implementation of `src/lib/subscription/verifier.ts` (on-chain path).

**This ADR must remain OPEN until the owner explicitly selects an option.**
Engineering must not implement a quota ledger choice without this decision.
