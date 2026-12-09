# Threat Model: Payment Verification

**Version:** 1.0 (Phase 07)  
**Status:** Draft — not yet reviewed by security auditor  
**Last updated:** 2026-12-09

---

## Scope

This document covers threats against the payment verification path: a user pays on-chain (Solana or EVM), and the platform verifies that payment to grant or renew a subscription.

**In scope:** Payment submission → finality check → entitlement grant → quota reset.  
**Out of scope:** RPC node outages (handled by circuit-breaker in ADR-006), private key / seed phrase compromise (user responsibility), and subscription contract exploit (covered by contract audit).

---

## Assets

| Asset | Value | Owner |
|---|---|---|
| Subscription entitlement | Grants access to paid features | User + Platform |
| User funds (USDC) | Transferred to platform fee wallet | User |
| Platform fee wallet | Receives subscription revenue | Platform |
| Quota counter | Tracks remaining calls per identity | Platform |
| Payment reference | Binds a payment to a subscription period | Platform |

---

## Threat catalogue

### T-01: Fake payment claim

**Description:** A user claims their subscription is paid by asserting a transaction signature or hash that does not exist, or exists but is for a different purpose.

**Impact:** Unauthorized access to paid features.

**Mitigation:**
- The verifier must call the chain's RPC (`getTransaction` / `eth_getTransactionReceipt`) and confirm:
  - Transaction exists and is finalized (not just seen in mempool).
  - Finality threshold: ≥ 1 confirmed block on Solana; ≥ 12 confirmations on Ethereum mainnet; ≥ safe head on L2.
- The subscription PDA / contract state is the authoritative record — not user-supplied claims.

---

### T-02: Replay of a previous payment

**Description:** A user reuses an old, legitimately paid transaction hash to renew their subscription after it has expired.

**Impact:** Free renewal without payment.

**Mitigation:**
- Each subscription period has a unique `payment_reference` derived from `(identity_id, period_start, nonce)`.
- The on-chain program / contract records the last accepted `payment_reference` per subscription PDA.
- Submitting a reference that is already recorded is rejected with `ERR_DUPLICATE_PAYMENT_REFERENCE`.

---

### T-03: Wrong-chain payment

**Description:** A user pays on Chain A (e.g. Ethereum) but presents the transaction to the verifier that expects Chain B (e.g. Solana).

**Impact:** Funds locked on Chain A; no entitlement granted. Or, if the verifier is confused, free entitlement granted.

**Mitigation:**
- Each payment adapter is chain-specific and always verifies the `chain_id` / cluster of the submitted transaction.
- The subscription entitlement record stores `source_chain_id`; mismatches are rejected.
- Cross-chain payments must go through an audited bridge/oracle that attests the source chain.

---

### T-04: Under-payment (wrong amount)

**Description:** A user pays less than the required USDC amount for a plan.

**Impact:** Unauthorized access to a plan they did not fully pay for.

**Mitigation:**
- The verifier performs an exact-amount check against the plan's canonical price at the time of purchase.
- Partial payment is rejected; there is no partial-upgrade path.
- Price is read from the on-chain program config, not from the client request.

---

### T-05: Wrong-recipient payment

**Description:** A user sends USDC to a wallet other than the platform fee wallet and presents that transaction as a subscription payment.

**Impact:** Platform receives no funds; entitlement granted if verifier is not strict.

**Mitigation:**
- The verifier checks that the destination address equals the canonical platform fee wallet recorded in the program config.
- The platform fee wallet address is embedded in the program as an immutable or owner-controlled constant.

---

### T-06: Front-running (payment reference interception)

**Description:** An attacker observes a user's payment reference in the mempool / pending state and submits the same reference with a different identity, linking the payment to their own account.

**Impact:** Payment credited to attacker's identity; victim loses funds without entitlement.

**Mitigation:**
- The payment reference includes the payer's wallet address (and optionally a commitment hash of the identity ID).
- The on-chain program checks that `tx.signer == payment_reference.payer_wallet`.
- Because the reference is signed by the payer's private key (implicit in the transaction), an attacker cannot forge it without controlling the payer's key.

---

### T-07: Cross-chain message manipulation

**Description:** When using a bridge or oracle to relay proof of payment from Chain A to Chain B, an attacker manipulates the message to change the amount, recipient, or identity.

**Impact:** Incorrect entitlement granted based on falsified bridge message.

**Mitigation:**
- Use only audited, production-grade bridges (e.g. Wormhole, LayerZero) with proven message authenticity guarantees.
- The bridge/oracle message must be verified on-chain by the subscription program — not trusted off-chain.
- Message must include: source chain ID, source tx hash, payer address, amount, recipient, payment reference — all signed by the bridge guardian set.
- Minimum bridge confirmation threshold: same as the source chain's finality threshold.

---

### T-08: Session elevation after payment failure

**Description:** A user initiates a payment, the transaction fails (reverted or dropped), but their session already reflects the upgraded plan.

**Impact:** Access to paid features without confirmed payment.

**Mitigation:**
- Entitlement is never upgraded before the verifier confirms on-chain finality.
- The session proof (HMAC-signed entitlement token) is only issued after successful `verifyEntitlement` call.
- Optimistic UI may show "pending" state; server enforces the confirmed state.

---

## Residual risks

| Risk | Likelihood | Impact | Accepted? |
|---|---|---|---|
| RPC node returning stale data | Low (mitigated by finality threshold) | High | Conditionally — requires circuit-breaker |
| Bridge guardian key compromise | Very low (multi-sig required) | Critical | Deferred to bridge security audit |
| Platform fee wallet compromise | Very low (HSM/multisig required) | Critical | Owner responsibility |

---

## Review and audit requirements

- This threat model must be reviewed by an independent security auditor before the payment verification path is enabled in production.
- Contract code must be audited against each threat listed above.
- The platform fee wallet address must be managed with multi-signature control (≥ 2-of-3).
