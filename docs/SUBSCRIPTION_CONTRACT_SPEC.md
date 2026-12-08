# Subscription Contract Specification

**Status:** SPEC ONLY — not deployed to mainnet or devnet. External audit required before deployment.

## 1. Overview

- **Billing chain:** Solana
- **Payment token:** USDC — mint `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`
- **Auto-renewal:** None. All subscriptions require manual renewal.
- **Transferability:** Non-transferable. Entitlement is a PDA bound to the paying wallet address. Wallet sale effectively transfers entitlement; this is disclosed in the UI before purchase.
- **Program state:** Spec-only. `MOCK_SUBSCRIPTION_PROGRAM_ID` env var activates mock mode in Phase 06.

---

## 2. Program Account Layout

Each subscriber has one PDA. Seeds: `["subscription", wallet_pubkey_bytes]`.

| Field            | Type   | Bytes        | Notes                                       |
| ---------------- | ------ | ------------ | ------------------------------------------- |
| `wallet`         | Pubkey | 32           | Subscriber wallet address                   |
| `plan`           | u8     | 1            | 0=free, 1=starter, 2=pro, 3=elite           |
| `start_time`     | i64    | 8            | Unix seconds, when subscription started     |
| `expiry_time`    | i64    | 8            | Unix seconds; 0 = no expiry (free tier)     |
| `payment_mint`   | Pubkey | 32           | Must equal USDC mint                        |
| `payment_amount` | u64    | 8            | Amount paid in USDC base units (6 decimals) |
| `version`        | u8     | 1            | Schema version; must be 1 for this spec     |
| `bump`           | u8     | 1            | PDA bump seed                               |
| **Total**        |        | **91 bytes** | Padded to 105 bytes for future fields       |

**No personal data, no API secrets, no email addresses stored on-chain.**

Discriminator prefix (Anchor): 8 bytes prepended. Full account size with discriminator: 113 bytes.

---

## 3. Instructions

### `subscribe(plan_id: u8, expected_amount: u64)`

User pays `expected_amount` USDC and the program writes the PDA.

**Validation:**

- `plan_id` must be 1, 2, or 3 (cannot subscribe to free via instruction)
- `expected_amount` must equal the canonical price for `plan_id` (enforced on-chain)
- `payment_mint` must equal USDC mint (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`)

**Execution order (checks-effects-interactions):**

1. Validate all inputs and account constraints
2. Update PDA state (write `plan`, `start_time`, `expiry_time`, `payment_amount`)
3. Execute SPL token `transfer_checked` from user to program vault

**Reentrancy:** Solana's account model serializes instruction execution at the program level. Cross-program invocations cannot re-enter this program mid-execution. Noted explicitly for auditors.

### `renew(plan_id: u8, expected_amount: u64)`

Extends an existing subscription. If the current subscription is unexpired, `expiry_time` extends from the current `expiry_time`. If expired, it extends from now. Same validation as `subscribe`.

### `cancel()`

User may zero out their own PDA. No refund — on-chain payments are final. Optional instruction; expiry-based access control is sufficient without it.

**Admin capability:** None. No admin can grant Elite or any paid plan without a real USDC payment transaction appearing on-chain. The program has no admin-grant instruction.

**Emergency pause:** A `pause` instruction gated on a multisig admin keypair can halt `subscribe` and `renew`. The admin cannot read or modify subscription state — pause only blocks new subscriptions. This multisig must be documented before mainnet deployment.

---

## 4. Verification Flow

1. Client calls `GET /api/subscription/verify?wallet=<address>`.
2. Server checks in-memory TTL cache (60-second TTL). Cache hit → return cached `SubscriptionEntitlement`.
3. Cache miss → `SubscriptionVerifier.verify(wallet, chain)` derives PDA address using `PublicKey.findProgramAddressSync(["subscription", walletPubkeyBytes], programId)`.
4. Call Solana RPC `getAccountInfo(pdaAddress)`.
5. Deserialize account data. Validate:
   - Account owner matches expected program ID
   - `version === 1`
   - `expiry_time > Date.now() / 1000` (or 0 for free tier)
   - `payment_mint === USDC mint` (for paid plans)
6. Return `SubscriptionEntitlement` with `verified: true`. If account does not exist → return free tier.
7. Any RPC error → return last cached value with `verified: false` (degraded mode). If no cache exists, return free tier with `verified: false`.

**Genesis hash check:** Verifier validates the connection is on Solana mainnet by comparing the genesis hash to `5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d`.

---

## 5. Replay and Reorg Handling

- Require ≥ 32 confirmations before treating a subscription payment as final.
- Subscription state is read from account state (`expiry_time` field), not from transaction history. This bounds reorg risk to the finality window (~12.8 seconds on Solana mainnet).
- The `nonce` field in the verifier struct provides replay protection for future signed entitlement proofs (Phase 07 MCP gateway).

---

## 6. Upgrade / Downgrade / Expiry Policy

| Scenario                 | Behavior                                                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Upgrade**              | User calls `subscribe` with a higher `plan_id`. Expiry starts fresh from now (no prorating in v1).                                         |
| **Downgrade**            | Not supported in v1. User must wait for current subscription to expire, then subscribe to lower plan.                                      |
| **Expiry**               | Verifier checks `expiry_time < Date.now() / 1000`. Expired subscription is treated as free tier.                                           |
| **Wrong chain**          | Verifier validates `chain === CHAIN_IDS.SOLANA_MAINNET`. All other chains rejected.                                                        |
| **Failed transaction**   | Program never writes PDA unless SPL `transfer_checked` succeeds. Partial execution reverts.                                                |
| **Wallet transfer/sale** | Entitlement follows the wallet. If a wallet is sold, the buyer inherits the remaining subscription. Disclosed to purchaser before signing. |

---

## 7. Transferability Decision

Entitlements are non-transferable by design — the PDA seeds are derived from the paying wallet's public key, so the account cannot be moved to another wallet.

However, because Solana wallets (keypairs) can be sold or handed off, **effective transferability exists at the wallet level**. The UI must display this disclosure before any subscription purchase:

> "This subscription is bound to your wallet address. If you transfer or sell access to this wallet, the subscription goes with it."

---

## 8. Security Checklist

- **SPL token safety:** Use `transfer_checked` (not `transfer`) to validate mint and decimals. This is equivalent to ERC-20's `safeTransfer`.
- **Reentrancy:** Not applicable on Solana (serialized execution model), but noted for auditors.
- **Admin pause:** Multisig-gated `pause` instruction. Admin cannot modify subscription state.
- **Owner validation:** `getAccountInfo` result must have `owner === program_id`. Reject otherwise.
- **PDA ownership:** PDA is owned by the subscription program. Only the program can modify it.
- **Integer overflow:** Use checked arithmetic in Rust (`checked_add`, `checked_mul`). Fail instruction on overflow.
- **Input sanitization:** `plan_id` validated against enum range 0–3. `expected_amount` validated against price table.

---

## 9. Audit Requirement

**This program MUST be audited by a recognized Solana security firm before mainnet deployment.** Suggested firms: OtterSec, Neodyme, Halborn, Sec3.

**Unresolved pre-audit questions:**

1. Price oracle: should `expected_amount` be fixed in USDC base units (simpler, no oracle needed) or dynamic via a price feed? Current spec: fixed USDC amounts (no oracle).
2. Refund policy: on-chain payments are final in v1. Future versions may implement time-locked refund windows.
3. Jurisdiction: legal/tax review required for USDC subscription revenue. See `docs/PRICING_AND_FEATURES.md` section 6.
4. Admin multisig composition: quorum and key holder policy not finalized.
5. Rate of expiry: current spec uses wall-clock time from server. Solana block time is used only for transaction finality, not subscription duration.

**Pre-mainnet checklist:**

- [ ] External security audit completed and all critical/high findings resolved
- [ ] Testnet deployment and full test suite passing
- [ ] Penetration test scoped to subscription program and verification API
- [ ] Legal review: stablecoin subscription compliance by target jurisdictions
- [ ] Admin multisig deployed and signers verified
- [ ] UI disclosure language reviewed by legal counsel
- [ ] Incident response plan for subscription-related bugs documented

---

## 10. Mock Mode (Phase 06)

No real Solana program is deployed in Phase 06. The verifier operates in mock mode:

- If `MOCK_SUBSCRIPTION_PROGRAM_ID` is set (and `NODE_ENV !== 'production'`), the verifier reads `MOCK_WALLET_PLAN_MAP` — a JSON string mapping wallet address to plan name.
- If a wallet is not in the map, the verifier returns free tier.
- Mock mode is blocked in production (`NODE_ENV === 'production'`).
- Real on-chain verification path uses `getAccountInfo` on the program address from `SUBSCRIPTION_PROGRAM_ID` env var.

**Example `MOCK_WALLET_PLAN_MAP`:**

```json
{
  "YourWalletAddress": "pro",
  "AnotherWallet": "elite"
}
```

This mock path enables full end-to-end testing of the subscription UI, API routes, and hook without mainnet/devnet interaction.

---

## Plan ID Reference

| Plan ID | Name    | Price       | Period    |
| ------- | ------- | ----------- | --------- |
| 0       | Free    | $0          | Perpetual |
| 1       | Starter | $4.99 USDC  | 7 days    |
| 2       | Pro     | $19.99 USDC | 30 days   |
| 3       | Elite   | $99.00 USDC | 30 days   |

## USDC Amount Reference (6 decimals)

| Plan    | Price USD | USDC Base Units |
| ------- | --------- | --------------- |
| Starter | $4.99     | 4_990_000       |
| Pro     | $19.99    | 19_990_000      |
| Elite   | $99.00    | 99_000_000      |
