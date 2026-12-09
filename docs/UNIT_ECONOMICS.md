# GEM HUNTER — Unit Economics Model

> **Disclaimer:** This is a planning model, not a profit projection. All figures are estimates based on assumptions listed in Section 1. Actual costs and revenues will differ. Do not use this document to make investment decisions.

---

## 1. Assumptions

All inputs are explicitly stated here. Change any assumption and recalculate.

| Assumption                     | Value                                        | Confidence                                                                                                    |
| ------------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Subscriber mix                 | 60% Starter, 35% Pro, 5% Elite               | Illustrative only                                                                                             |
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

Formula: `Gross MRR = 4.99 × S + 19.99 × P + 99 × E`

Where S = Starter subscribers, P = Pro subscribers, E = Elite subscribers, using 60/35/5 mix.

| Scenario          | Starter (S) | Pro (P) | Elite (E) | Gross MRR  |
| ----------------- | ----------- | ------- | --------- | ---------- |
| 100 subscribers   | 60          | 35      | 5         | $1,494.05  |
| 500 subscribers   | 300         | 175     | 25        | $7,470.25  |
| 1,000 subscribers | 600         | 350     | 50        | $14,940.50 |
| 5,000 subscribers | 3,000       | 1,750   | 250       | $74,702.50 |

**Calculation detail for 100 subscribers:**

- Starter: 60 × $4.99 = $299.40
- Pro: 35 × $19.99 = $699.65
- Elite: 5 × $99.00 = $495.00
- **Subtotal: $1,494.05**

> Note: Starter is a 7-day pass, not monthly. For MRR modeling, Starter revenue assumes re-purchase rate. At 100% re-purchase rate, Starter contributes $4.99 × (30/7) ≈ $21.39 per subscriber per month. The table above uses the simpler monthly-equivalent approximation ($4.99/subscriber). Actual Starter MRR depends on repurchase behavior.

---

## 3. Variable Cost per Subscriber per Month

Based on plan quota caps (max daily usage, 30-day month):

| Plan    | AI requests (max/day) | AI cost/month | RPC calls/month  | RPC cost/month | Total variable/month |
| ------- | --------------------- | ------------- | ---------------- | -------------- | -------------------- |
| Free    | 3                     | $0.00         | 1 (verification) | $0.0002        | **$0.0002**          |
| Starter | 20                    | $0.60         | 30               | $0.006         | **$0.606**           |
| Pro     | 100                   | $3.00         | 150              | $0.030         | **$3.030**           |
| Elite   | 400                   | $12.00        | 600              | $0.120         | **$12.120**          |

> These are **maximum** costs assuming users hit their quota every day. Average usage will be lower.

---

## 4. Contribution Margin by Plan

Gross price minus variable cost (at maximum usage):

| Plan    | Price  | Variable Cost (max) | Contribution Margin | Gross Margin % |
| ------- | ------ | ------------------- | ------------------- | -------------- |
| Starter | $4.99  | $0.606              | $4.384              | 87.9%          |
| Pro     | $19.99 | $3.030              | $16.960             | 84.8%          |
| Elite   | $99.00 | $12.120             | $86.880             | 87.8%          |

At **average** usage (assume 20% of quota):

| Plan    | Variable Cost (avg) | Contribution Margin (avg) | Gross Margin % (avg) |
| ------- | ------------------- | ------------------------- | -------------------- |
| Starter | ~$0.12              | ~$4.87                    | ~97.6%               |
| Pro     | ~$0.61              | ~$19.38                   | ~96.9%               |
| Elite   | ~$2.42              | ~$96.58                   | ~97.6%               |

---

## 5. Break-even Analysis

**Fixed monthly costs (excluding FTE):**

| Item                        | Monthly Cost  |
| --------------------------- | ------------- |
| Vercel Pro hosting          | $20.00        |
| Security audit amortization | $1,250.00     |
| Engineering / ops (1 FTE)   | [TBD]         |
| **Total (excl. FTE)**       | **$1,270.00** |

**At 100 subscribers (60S / 35P / 5E), assuming average usage (20% of quota):**

| Item                                    | Amount      |
| --------------------------------------- | ----------- |
| Gross MRR                               | $1,494.05   |
| Variable costs                          | −$44.46     |
| Fixed costs (excl. FTE)                 | −$1,270.00  |
| **Operating result (pre-FTE, pre-tax)** | **+$179.59** |

**Break-even subscriber count (excl. FTE):** approximately 86 subscribers at the 60/35/5 mix.

**Break-even with FTE:** Add FTE cost to fixed costs and recalculate. At $5,000/month FTE: break-even requires ~460 subscribers.

---

## 6. Stress Scenarios

### 6a. Conservative (downside)

Assumptions: 2× AI usage vs average, churn 20%, 30% lower conversion, 2× RPC cost.

| Plan    | AI cost (2× avg) | RPC cost (2×) | Variable/month |
| ------- | ---------------- | ------------- | -------------- |
| Starter | $0.24            | $0.012        | $0.252         |
| Pro     | $1.20            | $0.060        | $1.260         |
| Elite   | $4.80            | $0.240        | $5.040         |

At 500 subscribers (300S/175P/25E) with 20% higher churn (net 400 active):

- Gross MRR: 300×$4.99 + 175×$19.99 + 25×$99 = $7,470.25 (pre-churn) → ~$5,976 net
- Variable: 300×$0.252 + 175×$1.26 + 25×$5.04 = $75.6 + $220.5 + $126 = $422.10
- Fixed: $1,270
- **Operating result: $5,976 − $422 − $1,270 = +$4,284 (pre-FTE)** — still profitable at this scale.

### 6b. Expected

Base assumptions from Section 1. See Section 5 for 100-subscriber result.

### 6c. Stress (worst-case variable cost)

Assumptions: 2× RPC cost + 2× AI cost + provider outage requiring paid fallback RPC.

Elite variable cost at 2× max usage:

- AI: 400 req/day × 30 days × $0.002 = $24.00
- RPC: 600 × $0.0004 = $0.24
- **Elite variable: $24.24/month**

At 500 Elite subscribers: additional variable cost = 500 × ($24.24 − $12.12) = $6,060. Elite gross revenue = 500 × $99 = $49,500. Even at 2× cost, Elite contributes positively.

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
| Starter | $4.99      | $0.2495            | 249          |
| Pro     | $19.99     | $0.9995            | 999          |
| Elite   | $99.00     | $4.95              | 4,950        |

Current quota caps (3/20/100/400) are **well below** these ceilings, providing a large cost safety margin. If inference cost rises 10×, the caps would need to be reduced or prices raised.

**Re-derive quotas before each major hardware or provider change.**

---

## 9. Reserve Policy

**Operating reserve:** Keep at minimum 3 months of fixed costs (~$3,810 excluding FTE) in liquid reserves. If FTE is included at $5,000/month, reserve target is $18,810.

**Quota throttle trigger:** If variable cost per plan exceeds 10% of plan price in any calendar month, automatically queue excess requests rather than serve them. This prevents runaway costs during traffic spikes.

| Plan    | 10% of price | Variable cost trigger        |
| ------- | ------------ | ---------------------------- |
| Starter | $0.499       | Variable > $0.499/subscriber |
| Pro     | $1.999       | Variable > $1.999/subscriber |
| Elite   | $9.900       | Variable > $9.900/subscriber |

At current cost estimates, all plans are well below their triggers. Monitor monthly.
