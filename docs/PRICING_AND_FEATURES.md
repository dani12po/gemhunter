# GEM HUNTER — Pricing and Features

> **⚠️ Payments not live.** No charges will be made. The subscription program is not deployed on-chain. All users currently resolve to the Free plan. Paid plans are shown for planning purposes only. See `docs/KNOWN_LIMITATIONS.md` #7.

> **Disclosure:** When payments are enabled, prices will be USD equivalents paid in USDC on Solana. The exact token amount will be calculated at payment time and shown before you sign. On-chain payments are final — no refunds. This service will never auto-charge your wallet.

---

## 1. Pricing Tiers

| Plan        | Price  | Period            | Status           | Notes                                                                                             |
| ----------- | ------ | ----------------- | ---------------- | ------------------------------------------------------------------------------------------------- |
| **Free**    | $0     | Perpetual         | ✅ **Active**    | No payment required. Available now.                                                               |
| **Intro**   | $4.99  | 7-day access pass | 🔜 Planned       | One-time purchase. No auto-renewal. Access expires in 7 days.                                     |
| **Pro**     | $19.99 | 30-day period     | 🔜 Planned       | Manual renewal only. Exact expiry timestamp shown at purchase.                                    |
| **Premium** | $99.00 | 30-day period     | 🔜 Planned       | Manual renewal only. Exact expiry timestamp shown at purchase.                                    |

**Note on plan names:** The plan names used in code are `free`, `intro`, `pro`, `premium`. Earlier versions used `Starter`/`Elite` — these names are deprecated and have been updated throughout the UI and documentation.

**Intro plan:** A 7-day access pass for $4.99. Not a subscription; does not auto-renew. After 7 days access expires and must be repurchased.

**Monthly plans:** "30-day period" means 30 calendar days from purchase. The exact expiry timestamp (down to the second) is displayed in the UI after the transaction is confirmed on-chain.

---

## 2. Free Trial Engine

All visitors (no wallet required) can try each premium feature **2 times per feature**. This trial is enforced server-side.

**How it works:**
1. Each visitor receives a signed HMAC cookie on first request (`VISITOR_COOKIE_SECRET` env var required)
2. The server tracks trial uses per feature per visitor in the trial ledger (`src/lib/trial/`)
3. After 2 uses, the feature shows a locked/upgrade prompt
4. The locked prompt displays "Payments not live" until billing is activated

**Limitations:**
- Trial counts can be reset by clearing cookies or using private browsing — this is abuse-resistance, not strong identity verification
- Trial uses are tracked per feature ID (see `src/lib/features/registry.ts` for the full list)
- Server-enforced: the trial grant/deny decision is never made client-side

**Premium feature IDs (requires trial or paid plan):**
- `holders.full` — full holder distribution data
- `ai.deep_research` — AI deep analysis
- `terminal.advanced` — advanced terminal panels
- `charts.ohlcv` — OHLCV candlestick charts
- `market.liquidity` — liquidity depth analysis
- `whales.tracking` — whale wallet tracking

---

## 3. Feature Matrix

| Capability              | Free (now) | Intro ($4.99/7d) | Pro ($19.99/30d)         | Premium ($99/30d)     |
| ----------------------- | ---------- | ---------------- | ------------------------ | --------------------- |
| Token scanner           | ✅         | ✅               | ✅                        | ✅                   |
| Token detail (basic)    | ✅         | ✅               | ✅                        | ✅                   |
| Charts (OHLCV)          | 2 trial    | ✅               | ✅                        | ✅                   |
| Holder distribution     | 2 trial    | ✅               | ✅                        | ✅                   |
| AI analysis/day         | **3** + 2 trial | **20**      | **100**                  | **400**               |
| Watchlist assets        | **10**     | **50**           | **250**                  | **1,000**             |
| Token history depth     | 24h        | 7d               | 30d                      | 90d                   |
| Wallet watchlists       | **2**      | **10**           | **50**                   | **200**               |
| Scanner refresh         | Slow       | Standard         | Fast                     | Priority (capped)     |
| Security reports        | Basic      | Expanded         | Advanced                 | Advanced + batch      |
| MCP calls/day           | **0**      | **100** (read)   | **1,000** (read/prepare) | **5,000** (capped)    |
| Transaction preparation | No         | No               | Yes (no signing)         | Yes (no signing)      |
| Terminal workspace      | ✅         | ✅               | ✅                        | ✅                   |
| Advanced panels         | 2 trial    | ✅               | ✅                        | ✅                   |
| Support                 | Community  | Standard         | Priority queue           | Priority queue        |

All bold values are hard quota caps. "unlimited" is never used.

---

## 4. Quota Notes

- **Hard caps:** All quotas are enforced server-side. When a quota is reached: `"quota exceeded, upgrade plan or wait for reset"`. No grace overages.
- **Priority scanner:** For Premium — higher queue position, not guaranteed latency. Throughput depends on server load.
- **Quota reset:** AI request and MCP call quotas reset at UTC midnight.
- **Premium AI cap:** 400 AI requests/day — a high fixed cap, not unlimited.
- **MCP spend caps:** The 5,000/day cap is an absolute ceiling; gateway-level per-operation limits may be lower.

---

## 5. Payment Flow (when billing is enabled)

1. Connect your Solana wallet in the GEM HUNTER UI.
2. Navigate to Subscription → select a plan.
3. The system shows the exact USDC amount, expiry timestamp, and all fees before you sign.
4. Sign the USDC transfer in your wallet. No additional approvals required.
5. Server verifies the transaction on-chain (within 60 seconds of confirmation).
6. Plan activates immediately after verification.

**Fee disclosure:** All fees (USDC subscription amount + Solana network gas, ~0.000005 SOL) are shown before you sign. Platform fee is itemized separately from gas.

---

## 6. Renewal Policy

- **No auto-renewal.** GEM HUNTER never charges your wallet automatically.
- When fewer than 48 hours remain on a Pro or Premium subscription, the UI shows a renewal reminder.
- When an Intro pass expires, the UI shows a repurchase prompt.
- Lapsed subscriptions downgrade to Free immediately at expiry. No grace period.
- Upgrading before expiry: new subscription, expiry starts fresh (no prorating in v1).

---

## 7. Pre-launch Legal / Tax Checklist

The following items are unresolved and must be reviewed before activating real payments:

1. **Jurisdiction for USDC subscription revenue:** Legal review required for target markets.
2. **VAT / GST implications:** Digital services in EU, UK, and other jurisdictions may require collection and remittance.
3. **Refund policy:** Currently no refunds (on-chain payments are final). A formal policy must be drafted and displayed at checkout.
4. **KYC / AML requirements:** Subscription amounts are below typical reporting thresholds, but jurisdiction-specific rules vary.
5. **Securities law review:** Subscription access to market analysis tools may implicate financial services regulations.
6. **Stablecoin compliance:** Regulatory treatment of USDC varies by jurisdiction.
7. **Subscription contract audit:** The on-chain subscription program must be audited by a qualified security firm before deployment.

**None of these items block development. All must be resolved before accepting real payments.**
