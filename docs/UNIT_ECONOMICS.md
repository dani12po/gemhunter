# GEM HUNTER — Unit Economics Model

> **Disclaimer:** This is a planning model, not a profit projection. All figures are estimates based on assumptions listed in Section 1. Actual costs and revenues will differ. Do not use this document to make investment decisions.

---

## 1. Assumptions

All inputs are explicitly stated here. Change any assumption and recalculate.

| Assumption                     | Value                                        | Confidence                                                                                                    |
| ------------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Subscriber mix                 | 60% Intro, 35% Pro, 5% Premium               | Illustrative only                                                                                             |
| AI inference cost              | $0.001 per request                           | ESTIMATE — self-hosted Ollama on GPU hardware; electricity + hardware amortization; adjust after benchmarking |
| Solana RPC cost                | $0.0002 per verification call                | UNVERIFIED — Helius pay-as-you-go indicative pricing                                                          |
| DexScreener API                | $0 (free tier)                               | UNVERIFIED — rate limit not publicly documented                                                               |
| Pinata IPFS                    | $0 (free tier, 500 uploads/mo)               | UNVERIFIED — free tier limits subject to change                                                               |
| Vercel hosting                 | $20/month (Pro plan)                         | Verified as of 2024                                                                                           |
| Security audit (annual)        | $15,000 amortized = $1,250/month             | ESTIMATE — range $5,000–$50,000 depending on scope                                                            |
| Churn rate                     | 10% monthly                                  | Conservative assumption                                                                                       |
| Solana gas per subscription tx | ~$0.001 (≈ 0.000005 SOL × current SOL price) | ESTIMATE                                                                                                      |
| Engineering / ops (1 FTE)      | [TBD — market rate varies]                   | Not included in break-even calculation                                                                        |

---

## 2. Gross Revenue Scenarios

> **Plan name update (Phase 07):** "Starter" → **Intro**, "Elite" → **Premium** in canonical naming. Plan prices are unchanged.

> **⚠ INTRO $4.99 is a 7-day one-time pass, not a monthly recurring subscription.** For MRR modelling, Intro revenue assumes re-purchase behaviour. At 100% re-purchase rate, Intro contributes $4.99 × (30/7) ≈ $21.39 per subscriber per month. The table below uses the simpler monthly-equivalent approximation ($4.99/subscriber). Actual Intro MRR depends on repurchase rate and must be tracked separately.

> **All figures are planning models, not financial projections.** Do not use this document for investment decisions.

Formula: `Gross MRR = 4.99 × I + 19.99 × P + 99 × M`

Where I = Intro subscribers, P = Pro subscribers, M = Premium subscribers, using 60/35/5 mix.

| Scenario          | Intro (I) | Pro (P) | Premium (M) | Gross MRR (verified) |
| ----------------- | --------- | ------- | ----------- | -------------------- |
| 100 subscribers   | 60        | 35      | 5           | $1,494.05            |
| 500 subscribers   | 300       | 175     | 25          | $7,470.25            |
| 1,000 subscribers | 600       | 350     | 50          | $14,940.50           |
| 5,000 subscribers | 3,000     | 1,750   | 250         | $74,702.50           |

**Calculation detail — all scenarios verified:**

100 subscribers: 60×$4.99 + 35×$19.99 + 5×$99.00 = $299.40 + $699.65 + $495.00 = **$1,494.05** ✓

500 subscribers: 300×$4.99 + 175×$19.99 + 25×$99.00 = $1,497.00 + $3,498.25 + $2,475.00 = **$7,470.25** ✓

1,000 subscribers: 600×$4.99 + 350×$19.99 + 50×$99.00 = $2,994.00 + $6,996.50 + $4,950.00 = **$14,940.50** ✓

5,000 subscribers: 3,000×$4.99 + 1,750×$19.99 + 250×$99.00 = $14,970.00 + $34,982.50 + $24,750.00 = **$74,702.50** ✓

---

## 3. Variable Cost per Subscriber per Month

Based on plan quota caps (max daily usage, 30-day month):

| Plan    | AI requests (max/day) | AI cost/month | RPC calls/month  | RPC cost/month | Total variable/month |
| ------- | --------------------- | ------------- | ---------------- | -------------- | -------------------- |
| Free    | 3                     | $0.00         | 1 (verification) | $0.0002        | **$0.0002**          |
| Intro   | 20                    | $0.60         | 30               | $0.006         | **$0.606**           |
| Pro     | 100                   | $3.00         | 150              | $0.030         | **$3.030**           |
| Premium | 400                   | $12.00        | 600              | $0.120         | **$12.120**          |

> These are **maximum** costs assuming users hit their quota every day. Average usage will be lower.

---

## 4. Contribution Margin by Plan

> **All figures are planning models, not financial projections.**

Gross price minus variable cost (at maximum usage):

| Plan    | Price  | Variable Cost (max) | Contribution Margin | Gross Margin % |
| ------- | ------ | ------------------- | ------------------- | -------------- |
| Intro   | $4.99  | $0.606              | $4.384              | 87.9%          |
| Pro     | $19.99 | $3.030              | $16.960             | 84.8%          |
| Premium | $99.00 | $12.120             | $86.880             | 87.8%          |

At **average** usage (assume 20% of quota):

| Plan    | Variable Cost (avg) | Contribution Margin (avg) | Gross Margin % (avg) |
| ------- | ------------------- | ------------------------- | -------------------- |
| Intro   | ~$0.12              | ~$4.87                    | ~97.6%               |
| Pro     | ~$0.61              | ~$19.38                   | ~96.9%               |
| Premium | ~$2.42              | ~$96.58                   | ~97.6%               |

> Note: "Intro" is a 7-day one-time pass. Contribution margin per pass-holder is based on the $4.99 pass price, not a monthly rate. See Section 2 for MRR modelling notes.

### Gross Revenue minus Variable Costs (scenario view)

This is **gross revenue minus variable costs only** — not operating profit. Fixed costs (hosting, audit, development) must be subtracted separately.

| Scenario          | Gross MRR  | Est. Variable Costs (avg usage) | Gross Contribution |
| ----------------- | ---------- | -------------------------------- | ------------------ |
| 100 subscribers   | $1,494.05  | ~$44.46                          | ~$1,449.59         |
| 500 subscribers   | $7,470.25  | ~$222.30                         | ~$7,247.95         |
| 1,000 subscribers | $14,940.50 | ~$444.60                         | ~$14,495.90        |
| 5,000 subscribers | $74,702.50 | ~$2,223.00                       | ~$72,479.50        |

Variable cost estimates assume 20% average quota usage and the 60/35/5 mix.

### Fixed Costs and Break-even

**Fixed monthly costs (excluding FTE):**

| Item                        | Monthly Cost  |
| --------------------------- | ------------- |
| Vercel Pro hosting          | $20.00        |
| Security audit amortization | $1,250.00     |
| Engineering / ops (1 FTE)   | [TBD]         |
| **Total (excl. FTE)**       | **$1,270.00** |

**Break-even subscriber mix (excluding FTE):** approximately 86 subscribers at the 60/35/5 Intro/Pro/Premium mix.

**Break-even with FTE:** At $5,000/month FTE cost, break-even requires approximately 460 subscribers.

---

## 5. Break-even Analysis

> **All figures are planning models, not financial projections.**

See the Fixed Costs and Break-even subsection in Section 4 for the full break-even calculation.

**At 100 subscribers (60I / 35P / 5M), assuming average usage (20% of quota):**

| Item                                    | Amount       |
| --------------------------------------- | ------------ |
| Gross MRR                               | $1,494.05    |
| Variable costs                          | −$44.46      |
| Fixed costs (excl. FTE)                 | −$1,270.00   |
| **Operating result (pre-FTE, pre-tax)** | **+$179.59** |

**Break-even subscriber count (excl. FTE):** approximately 86 subscribers at the 60/35/5 mix.

**Break-even with FTE:** Add FTE cost to fixed costs and recalculate. At $5,000/month FTE: break-even requires ~460 subscribers.

---

## 6. Stress Scenarios

### 6a. Conservative (downside)

Assumptions: 2× AI usage vs average, churn 20%, 30% lower conversion, 2× RPC cost.

| Plan    | AI cost (2× avg) | RPC cost (2×) | Variable/month |
| ------- | ---------------- | ------------- | -------------- |
| Intro   | $0.24            | $0.012        | $0.252         |
| Pro     | $1.20            | $0.060        | $1.260         |
| Premium | $4.80            | $0.240        | $5.040         |

At 500 subscribers (300S/175P/25E) with 20% higher churn (net 400 active):

- Gross MRR: 300×$4.99 + 175×$19.99 + 25×$99 = $7,470.25 (pre-churn) → ~$5,976 net
- Variable: 300×$0.252 + 175×$1.26 + 25×$5.04 = $75.6 + $220.5 + $126 = $422.10
- Fixed: $1,270
- **Operating result: $5,976 − $422 − $1,270 = +$4,284 (pre-FTE)** — still profitable at this scale.

### 6b. Expected

Base assumptions from Section 1. See Section 5 for 100-subscriber result.

### 6c. Stress (worst-case variable cost)

Assumptions: 2× RPC cost + 2× AI cost + provider outage requiring paid fallback RPC.

**Premium variable cost at 2× max usage:**

- AI: 400 req/day × 30 days × $0.002 = $24.00
- RPC: 600 × $0.0004 = $0.24
- **Premium variable: $24.24/month**

At 500 Premium subscribers: additional variable cost = 500 × ($24.24 − $12.12) = $6,060. Premium gross revenue = 500 × $99 = $49,500. Even at 2× cost, Premium contributes positively.

**Key insight:** AI cost is the dominant variable cost driver. If inference cost rises above $0.01/request, margins compress significantly. Hard quota caps exist precisely to bound this risk.

---

## 7. Revenue Safeguards

- Swap fee revenue (0.5% platform fee on Jupiter swaps) is not counted in MRR. It is a separate revenue stream with different dynamics.
- All platform fees are displayed to the user before signing. No hidden charges.
- No return or investment performance claims are made in this document or in the product UI.
- All prices are in USD-equivalent USDC. Exchange rate between USD and USDC is 1:1 by design (USDC is a regulated stablecoin), but this assumption should be monitored.

---

## 8. Quota Cost Calibration

Quotas must be re-derived after measuring actual inference cost on target hardware. Use this formula:

```
max_requests_per_plan = (plan_price × target_margin) / cost_per_request
```

**Example at $0.001/request and 95% margin target:**

| Plan    | Plan Price | 95% Revenue for AI | Max requests |
| ------- | ---------- | ------------------ | ------------ |
| Intro   | $4.99      | $0.2495            | 249          |
| Pro     | $19.99     | $0.9995            | 999          |
| Premium | $99.00     | $4.95              | 4,950        |

Current quota caps (3/20/100/400) are **well below** these ceilings, providing a large cost safety margin. If inference cost rises 10×, the caps would need to be reduced or prices raised.

**Re-derive quotas before each major hardware or provider change.**

---

## 9. Reserve Policy

**Operating reserve:** Keep at minimum 3 months of fixed costs (~$3,810 excluding FTE) in liquid reserves. If FTE is included at $5,000/month, reserve target is $18,810.

**Quota throttle trigger:** If variable cost per plan exceeds 10% of plan price in any calendar month, automatically queue excess requests rather than serve them. This prevents runaway costs during traffic spikes.

| Plan    | 10% of price | Variable cost trigger        |
| ------- | ------------ | ---------------------------- |
| Intro   | $0.499       | Variable > $0.499/subscriber |
| Pro     | $1.999       | Variable > $1.999/subscriber |
| Premium | $9.900       | Variable > $9.900/subscriber |

At current cost estimates, all plans are well below their triggers. Monitor monthly.
