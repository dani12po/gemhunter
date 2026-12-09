# GEM HUNTER — Revenue Allocation Framework

> **Disclaimer:** All percentages and figures in this document are planning defaults, not financial commitments. The owner may adjust every category each revenue cycle based on actual conditions. This is a governance model, not a spending contract.

> **SAFETY:** No spending is automatic. Every procurement, upgrade, or budget change requires explicit owner approval. This document describes how decisions *should* be made — it does not execute any action.

---

## 1. Purpose

This framework provides a default allocation model for how subscription revenue can be reinvested to improve GEM HUNTER's data quality, reliability, and operational resilience. It establishes:

- Allocation categories and default percentages.
- Rules for when provider upgrades should be considered.
- Safety guardrails against automatic spending.
- A trigger-based decision process requiring human approval.

---

## 2. Allocation Categories

Each category is a **planning default**. Actual allocation is determined by the owner each revenue cycle (monthly or quarterly).

| Category | Min % | Default % | Max % | Description |
|---|---|---|---|---|
| Data provider upgrades | 30% | 35% | 40% | Upgrading free-tier providers to paid plans, adding new data sources |
| Hosting & infrastructure | 10% | 15% | 20% | Vercel, RPC node providers, CDN, storage |
| Security audits | 5% | 10% | 15% | Smart contract audits, penetration testing, dependency audits |
| Development & maintenance | 25% | 30% | 35% | Engineering, feature work, bug fixes, technical debt |
| Operating reserve | 5% | 10% | 15% | Liquidity buffer — minimum 3 months of fixed costs |

**Total defaults: 100%.** The owner adjusts percentages each cycle; they must sum to 100%.

### Notes on each category

**Data provider upgrades (default 35%)**
The largest single allocation because data quality is the primary differentiator of paid tiers. Allocations from this category fund provider plan upgrades only when trigger conditions are met (see Section 4).

**Hosting & infrastructure (default 15%)**
Covers Vercel Pro, paid RPC endpoints (Helius, QuickNode), and any ancillary infrastructure. This scales sub-linearly with subscriber count due to serverless economics.

**Security audits (default 10%)**
Smart contract audits at $15,000–$50,000 per scope; amortised monthly. Dependency and API security reviews. This category must never be reduced below minimum until at least one complete audit cycle has been completed.

**Development & maintenance (default 30%)**
Includes engineering time for new features, bug fixes, compliance, and performance improvements. If no FTE is employed, this may be held in reserve for contract work.

**Operating reserve (default 10%)**
Liquid reserve. Target: minimum 3 months of total fixed costs (see `docs/UNIT_ECONOMICS.md` Section 9). Once the reserve target is met, excess can be reallocated by the owner — typically to data providers or development.

---

## 3. Budget Cap per Provider

No single provider upgrade may consume more than a defined percentage of monthly gross revenue without an explicit approval cycle.

| Situation | Default Cap |
|---|---|
| Any single provider per month | ≤15% of monthly gross revenue |
| All providers combined per month | ≤35% of monthly gross revenue (the Data provider upgrade allocation) |
| Any single multi-month contract | Requires separate owner approval outside the monthly cycle |

These caps exist to prevent a single provider commitment from consuming the entire data-provider allocation. The owner may override these caps with an explicit approval record.

---

## 4. Provider Upgrade Trigger Rules

A provider upgrade should be **considered** (not automatically approved) when at least one of the following conditions is true:

| Trigger | Threshold | Notes |
|---|---|---|
| Provider failure rate | > 5% over a 30-day rolling window | Measured by circuit breaker stats; label as 'estimated' if not instrumented |
| Missing data rate | > 10% of requests return missing required fields | From provider quality monitoring |
| User demand signals | Sustained demand for data the current tier cannot serve | From feature requests, support tickets, or usage patterns |
| Rate limit hit rate | > 20% of requests are throttled or rejected | From provider adapter error logs |
| Stale cache hit rate | > 30% of responses served from stale cache | Indicates provider is too slow or rate-limited |

**All four of these must also be true before a recommendation is raised:**
1. Trigger condition is met and has persisted for at least 14 days.
2. The upgrade would address the root cause of the trigger.
3. A `ProviderProcurementConfig` entry exists with the proposed plan details.
4. The monthly cost is within the provider budget cap for the current revenue level.

Even when all conditions are met, the upgrade proceeds **only with owner approval**. The system raises a recommendation; the owner decides.

---

## 5. Spending Decision Process

```
1. Trigger condition detected (automated or manual observation)
         ↓
2. ROI scoring run via scoreProviderROI() — produces 'consider' / 'hold' / 'unknown'
         ↓
3. Admin procurement page shows recommendation with justification
         ↓
4. Owner reviews: data rights, cost, budget cap, alternatives
         ↓
5. Owner approves: updates ProviderProcurementConfig.approvalState = 'approved'
         ↓
6. Owner manually enables the provider plan (no automatic billing)
         ↓
7. Update DATA_LICENSING_POLICY.md with new provider terms review
         ↓
8. Monitor for 30 days; confirm trigger is resolved
```

No step in this process is automated. The system only provides information and recommendations.

---

## 6. What This Framework Does NOT Do

- It does not purchase any provider plan.
- It does not renew any subscription automatically.
- It does not transfer funds from subscription revenue to any provider account.
- It does not create any binding commitment or financial projection.
- It does not activate any billing without explicit owner action.

---

## 7. Scenario Models

### 7.1 At 100 subscribers (Gross MRR ~$1,494)

| Category | Default % | Monthly Amount |
|---|---|---|
| Data provider upgrades | 35% | ~$523 |
| Hosting & infrastructure | 15% | ~$224 |
| Security audits | 10% | ~$149 |
| Development & maintenance | 30% | ~$448 |
| Operating reserve | 10% | ~$149 |

**Note:** At 100 subscribers, the data provider allocation (~$523) is not yet sufficient for most paid provider plans. The reserve should accumulate until a meaningful upgrade is viable.

### 7.2 At 500 subscribers (Gross MRR ~$7,470)

| Category | Default % | Monthly Amount |
|---|---|---|
| Data provider upgrades | 35% | ~$2,615 |
| Hosting & infrastructure | 15% | ~$1,121 |
| Security audits | 10% | ~$747 |
| Development & maintenance | 30% | ~$2,241 |
| Operating reserve | 10% | ~$747 |

At this scale, the data provider allocation (~$2,615/month) can cover most paid API tiers for primary providers.

### 7.3 At 1,000 subscribers (Gross MRR ~$14,941)

| Category | Default % | Monthly Amount |
|---|---|---|
| Data provider upgrades | 35% | ~$5,229 |
| Hosting & infrastructure | 15% | ~$2,241 |
| Security audits | 10% | ~$1,494 |
| Development & maintenance | 30% | ~$4,482 |
| Operating reserve | 10% | ~$1,494 |

A full security audit cycle becomes viable at this scale.

---

## 8. Relationship to Other Documents

| Document | Relationship |
|---|---|
| `docs/UNIT_ECONOMICS.md` | Revenue and cost assumptions underlying the allocation amounts |
| `docs/DATA_LICENSING_POLICY.md` | Governs which providers are eligible for upgrade (terms review required) |
| `src/lib/providers/procurementDefaults.ts` | Machine-readable provider cost and approval records |
| `src/lib/providers/roiScoring.ts` | Scores providers by demand signals to support upgrade decisions |
| `src/app/(app)/app/admin/procurement/page.tsx` | Read-only admin view of procurement status and ROI scores |

---

## 9. Review Schedule

This framework should be reviewed:
- At the start of each major revenue tier milestone (100, 500, 1,000, 5,000 subscribers).
- When a provider's pricing or terms change materially.
- When a new data domain is added.
- At minimum once per calendar year.

**Responsible party:** Platform owner.
