# GEM HUNTER — Pricing and Features

> **Disclosure:** Prices are USD equivalents paid in USDC on Solana. The exact token amount is calculated at payment time and shown before you sign the transaction. On-chain payments are final — no refunds. This service does not auto-charge your wallet.

---

## 1. Pricing Tiers

| Plan        | Price  | Period            | Notes                                                                                             |
| ----------- | ------ | ----------------- | ------------------------------------------------------------------------------------------------- |
| **Free**    | $0     | Perpetual         | No payment required                                                                               |
| **Starter** | $4.99  | 7-day access pass | One-time purchase. No auto-renewal. Access expires in 7 days. Must repurchase to continue access. |
| **Pro**     | $19.99 | 30-day period     | Manual renewal only. Exact expiry timestamp shown at purchase.                                    |
| **Elite**   | $99.00 | 30-day period     | Manual renewal only. Exact expiry timestamp shown at purchase.                                    |

**Important — Starter plan:** The Starter plan is a 7-day access pass for $4.99. It is not a subscription and does not auto-renew. After 7 days your access expires and you must repurchase to continue. The word "trial" is not used for this plan — it is a paid pass with a fixed 7-day window.

**Monthly plans:** "30-day period" means 30 calendar days from the moment of purchase. The exact expiry timestamp (down to the second) is displayed in the UI immediately after the transaction is confirmed on-chain.

---

## 2. Feature Matrix

| Capability              | Free      | Starter             | Pro                      | Elite                 |
| ----------------------- | --------- | ------------------- | ------------------------ | --------------------- |
| AI requests/day         | **3**     | **20**              | **100**                  | **400**               |
| Watchlist assets        | **10**    | **50**              | **250**                  | **1,000**             |
| Token detail history    | 24h       | 7d                  | 30d                      | 90d                   |
| Wallet watchlists       | **2**     | **10**              | **50**                   | **200**               |
| Scanner refresh         | Slow      | Standard            | Fast                     | Priority (capped)     |
| Security reports        | Basic     | Expanded            | Advanced                 | Advanced + batch      |
| MCP calls/day           | **0**     | **100** (read-only) | **1,000** (read/prepare) | **5,000** (capped)    |
| Transaction preparation | No        | No                  | Yes (no signing)         | Yes (no signing)      |
| Batch analysis          | No        | Limited             | Yes                      | Larger capped batches |
| Support                 | Community | Standard            | Priority queue           | Priority queue        |

All values in bold are **hard quota caps**. The word "unlimited" is never used — every plan has a defined upper limit.

---

## 3. Quota Notes

- **Hard caps:** All quotas are enforced server-side. When a quota is reached, the request is rejected with: `"quota exceeded, upgrade plan or wait for reset"`. No grace overages.
- **Priority scanner:** "Priority" refresh for Elite means higher queue position, not guaranteed latency. Actual throughput depends on server load.
- **Quota reset:** AI request and MCP call quotas reset at UTC midnight.
- **Elite AI cap:** Elite is capped at 400 AI requests/day. This is not unlimited — it is a high fixed cap chosen based on cost modeling.
- **MCP spend caps:** Elite MCP access requires spend caps configured in the MCP gateway. The 5,000/day cap is an absolute ceiling; gateway-level per-operation limits may be lower.

---

## 4. Payment Flow

1. Connect your Solana wallet in the GEM HUNTER UI.
2. Navigate to Subscription → select a plan.
3. The system shows the exact USDC amount, the expiry timestamp, and all fees before you sign.
4. Sign the USDC transfer transaction in your wallet. No additional approvals are required.
5. The server verifies the transaction on-chain (within 60 seconds of confirmation).
6. Plan activates immediately after verification. Expiry timestamp is displayed in the UI.

**Fee disclosure:** All fees (USDC subscription amount + Solana network gas, estimated ~0.000005 SOL) are shown in the transaction preview before you sign. Platform fee is itemized separately from gas.

---

## 5. Renewal Policy

- **No auto-renewal.** GEM HUNTER never charges your wallet automatically.
- When fewer than 48 hours remain on a Pro or Elite subscription, the UI shows a renewal reminder.
- When a Starter pass expires, the UI shows a repurchase prompt.
- Lapsed subscriptions downgrade to the Free tier immediately at expiry. No grace period.
- Upgrading before expiry: creates a new subscription. Expiry starts fresh from the upgrade date (no prorating in v1).

---

## 6. Pre-launch Legal / Tax Checklist

The following items are unresolved and require review before billing goes live:

1. **Jurisdiction for USDC subscription revenue:** Different jurisdictions treat cryptocurrency subscription payments differently. Legal review required for target markets.
2. **VAT / GST implications:** Digital services in the EU, UK, and other jurisdictions may require VAT/GST collection and remittance. Status: unresolved.
3. **Refund policy:** Currently no refunds (on-chain payments are final). A formal refund policy must be drafted and displayed at checkout.
4. **KYC / AML requirements:** Subscription amounts are below typical reporting thresholds, but jurisdiction-specific rules vary. Legal review required.
5. **Securities law review:** Subscription access to market analysis tools may implicate financial services regulations in some jurisdictions. Legal review required.
6. **Stablecoin compliance:** Regulatory treatment of USDC varies by jurisdiction. Confirm payment mechanism is compliant before launch.

**None of the above items block development, but all must be resolved before accepting real payments from users.**
