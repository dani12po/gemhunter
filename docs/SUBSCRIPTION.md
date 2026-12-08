# Subscription

Wallet-based subscription system. **Current status: MOCK** — the on-chain subscription program is spec-only and not deployed, so every wallet effectively resolves to the free plan. See "Current status" below.

## Plans

| Plan    | Price       | Period    | Notes                                                                                                                                                           |
| ------- | ----------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Free    | $0          | perpetual | Default for every wallet                                                                                                                                        |
| Starter | $4.99 USDC  | 7 days    | **One-time 7-day access pass.** Non-renewing — when it expires you must purchase again to continue. This is a paid pass with a fixed 7-day window, not a trial. |
| Pro     | $19.99 USDC | 30 days   | Manual renewal only                                                                                                                                             |
| Elite   | $99.00 USDC | 30 days   | Manual renewal only                                                                                                                                             |

Quotas per plan (AI requests/day, MCP calls/day) are listed in [PRICING_AND_FEATURES.md](PRICING_AND_FEATURES.md) and enforced server-side (AI: 3/20/100/400; MCP: 10/100/1000/5000).

## Payment flow (as designed; not live)

1. Connect your Solana wallet in the UI (Subscription page).
2. Select a plan; the UI shows the exact USDC amount (6 decimals), the expiry timestamp, and fees before signing.
3. Sign the USDC transfer in your wallet. No approval beyond the single signed transaction; nothing is auto-charged.
4. The on-chain program (per [SUBSCRIPTION_CONTRACT_SPEC.md](SUBSCRIPTION_CONTRACT_SPEC.md)) writes a PDA seeded `["subscription", wallet]` with plan, start, expiry, and amount.
5. The verifier (`/api/subscription/verify`) reads that PDA via `getAccountInfo` and returns plan + a signed entitlement proof.

## Expiry

- Entitlements carry an explicit `expiryTs` (unix seconds). Expired → treated as free tier immediately, no grace period.
- Renewal is manual: fewer than 48 h remaining → the UI shows a renewal reminder. There is **no auto-renewal and the service never charges the wallet automatically**.
- Renewal consent: each renewal is a fresh, explicitly signed transaction — consent happens per purchase, never implicitly.

## Refunds

**Policy: pending.** On-chain USDC payments are final in v1; no refund mechanism is implemented. A formal refund policy must be drafted and displayed at checkout before real billing goes live (see the legal checklist in PRICING_AND_FEATURES.md section 6).

## Current status — MOCK

- The subscription program is **not deployed** (spec-only, audit required first — see [SUBSCRIPTION_CONTRACT_SPEC.md](SUBSCRIPTION_CONTRACT_SPEC.md) section 9).
- `SubscriptionVerifier` runs in mock mode when `MOCK_SUBSCRIPTION_PROGRAM_ID` is set (and `NODE_ENV !== 'production'`): plan lookups come from the `MOCK_WALLET_PLAN_MAP` env var, everything else resolves to free.
- In production, mock mode is blocked; with no deployed program, **all users are effectively on the free plan**.
- Do not accept real payments or advertise paid plans until the program is deployed and audited (release blocker, carried from Phase 06).
