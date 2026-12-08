# ADR-005: On-Chain Subscription Contract

**Status:** Accepted  
**Date:** 2025-01-01  
**Deciders:** GEM HUNTER architecture team

---

## Context

GEM HUNTER monetizes through feature gating by subscription plan. We must decide where subscription state lives and how it is verified.

Options evaluated:

- Server-side database row (`{ wallet, plan, expiresAt }`)
- Third-party subscription service (Stripe, Paddle)
- On-chain Solana program owning a subscription registry

A server-side database creates the trust problem described in ADR-001: the server can be compromised, modified, or spoofed. A third-party service introduces an external payment processor that takes a cut and requires users to trust a centralized entity. An on-chain program is auditable, permissionless, and verifiable by anyone without trusting GEM HUNTER's servers.

---

## Decision

Subscription state is stored in a Solana program (to be developed in Phase 06). The program maintains a subscription registry PDA per wallet. `SubscriptionVerifier` reads this PDA on each verification request and caches the result for 60 seconds.

**Payment assets:**

- Primary: SOL (native, no additional token approval needed)
- Secondary: USDC on Solana (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`)
- Final payment asset decided in Phase 06 based on user research and program design.

**Plans and pricing (subject to revision):**

| Plan    | Price  | Duration              | AI queries/day |
| ------- | ------ | --------------------- | -------------- |
| Free    | —      | Indefinite            | 3              |
| Starter | $4.99  | 7 days (introductory) | 50             |
| Pro     | $19.99 | 30 days               | 150            |
| Elite   | $99    | 30 days               | 400            |

**No auto-renewal:** The contract does not auto-charge. Each subscription period requires an explicit user transaction. If a user wants recurring billing, they must manually re-subscribe. This is a deliberate choice to avoid hidden charges and regulatory risk.

**Verification flow:**

1. User connects wallet.
2. `SubscriptionVerifier.verify(wallet, chainId)` checks in-memory TTL cache (60s).
3. On cache miss, reads the subscription PDA from the Solana program.
4. Returns `SubscriptionEntitlement` with `plan`, `expiresAt`, and `verified: true/false`.
5. `localStorage` may cache the last verified result with a 24-hour TTL for degraded mode (RPC outage), but it is never treated as authoritative for feature gating.

**localStorage is never subscription proof.** Any feature gate must call `SubscriptionVerifier.verify()`. The `localStorage` cached value is used only for UI rendering during the brief window before the on-chain check completes, and displayed with a "verifying..." indicator.

---

## Consequences

### Positive

- Subscription state is on-chain and auditable. Users can verify their own subscription without trusting GEM HUNTER's server.
- No server-side payment processing logic. The program handles it.
- Permissionless: future integrations (other apps using GEM HUNTER's subscription oracle) are possible.

### Negative

- Phase 06 requires a Solana program audit before production use. An unaudited program handling payments is a security risk.
- RPC outages affect verification. The 24-hour localStorage fallback mitigates this but does not eliminate it.
- SOL price volatility means USD-equivalent pricing requires dynamic price lookup at payment time, adding complexity.
- No refunds — on-chain payments are final. Refund policy must be communicated clearly in the UI before payment.

---

## Related ADRs

- ADR-001: no database (subscription is on-chain, not in a DB)
- ADR-004: AI inference (quota per plan)
- ADR-006: MCP gateway (subscription used to gate MCP access)
