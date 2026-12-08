# ADR-006: MCP Authentication and Quota

**Status:** Accepted  
**Date:** 2025-01-01  
**Deciders:** GEM HUNTER architecture team

---

## Context

GEM HUNTER will expose a Model Context Protocol (MCP) gateway allowing AI agents to query on-chain data, trigger analysis, and read subscription-gated intelligence. We must decide how to authenticate these calls and enforce per-tier quota without a persistent database.

Options evaluated:

- API key stored in a database with quota counter column
- Signed short-lived JWT with embedded quota claims
- API key with on-chain verification per request (too slow)

---

## Decision

**Authentication:** Signed short-lived API keys (JWTs) tied to on-chain subscription verification. When a user subscribes (or renews), the MCP gateway issues a JWT that embeds their `plan`, `expiresAt`, and `quotaPerDay`. The JWT is signed with a server-held key pair. The gateway verifies the JWT signature without hitting the chain on every request.

JWT TTL matches the subscription period (7 days for Starter, 30 days for Pro/Elite). On JWT expiry, the user must re-verify on-chain to get a new token.

**Access levels by plan:**

| Plan    | MCP access        | Operations                                    |
| ------- | ----------------- | --------------------------------------------- |
| Free    | Read-only limited | Token metadata, basic market data             |
| Starter | Read-only full    | All read operations                           |
| Pro     | Mixed             | Reads + swap simulation + risk analysis       |
| Elite   | Full              | All operations including AI-assisted analysis |

**Quota enforcement:** Per-key in-memory counter with a 24-hour rolling window. The counter is per-process (not shared across instances). This is acceptable because quota is advisory — users who hit the limit are rate-limited, not charged extra. The acceptable error rate (a request going through that should have been blocked) is low given typical request rates.

If global quota is needed (Phase 07+), a lightweight shared store (Redis) is added for counters only — not for user data. This does not violate ADR-001 because quota counters are not user identity data.

**Rate limit response:** HTTP 429 with `Retry-After: <seconds>` header. No exponential backoff required from the gateway — clients are responsible for respecting `Retry-After`.

**Stateless design:** The JWT contains all information needed to authorize a request. No database lookup is needed per request. The only external dependency is verifying the JWT signature (local crypto operation).

**Phase 07 implementation:** The full MCP gateway is built in Phase 07. Phase 02 defines the auth model. Phase 02 does not ship any MCP endpoints.

---

## Consequences

### Positive

- Stateless authorization — horizontally scalable.
- No per-request RPC calls for auth, keeping latency low.
- Quota is embedded in the token, not a database row.
- Plan downgrades are enforced at JWT expiry (can't forge a higher plan claim without the server's signing key).

### Negative

- Plan upgrades are not reflected until the next JWT is issued. A user who upgrades mid-period continues to operate at their old quota until they re-verify and get a new token. The UI should prompt re-verification after a subscription change.
- JWT signing key compromise means all issued tokens must be revoked. Rotation requires a migration step.
- Per-process quota means users on a cluster may get more than their daily quota if requests hit different instances. Acceptable for a soft quota (rate limiting) but not suitable for hard billing limits.

---

## Related ADRs

- ADR-001: no database
- ADR-005: subscription contract (source of truth for plan)
- ADR-004: AI inference (quota consumption)
