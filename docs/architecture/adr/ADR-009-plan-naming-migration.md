# ADR-009: Plan Naming Migration (starter → intro, elite → premium)

| Field | Value |
|---|---|
| **Status** | **ACCEPTED** |
| **Date** | 2026-12-09 |
| **Deciders** | Product owner (decision recorded) |

## Context

The GEM HUNTER repository currently uses `FREE / STARTER / PRO / ELITE` as plan identifiers throughout types, tests, UI, and API responses. The product owner has decided on target plan names that better reflect positioning:

| Legacy name | Target name | Price |
|---|---|---|
| `free` | `free` | $0 — no change |
| `starter` | `intro` | $4.99 / 7 days |
| `pro` | `pro` | $19.99 / 30 days — no change |
| `elite` | `premium` | $99 / 30 days |

The on-chain subscription contract has **not been deployed** yet, so there is no live production data to migrate. The UI and type system are the only affected artifacts at this stage.

## Decision

Adopt the new names (`intro`, `premium`) as the canonical plan identifiers going forward. Introduce additive alias types and a normalization helper so the codebase can transition incrementally without breaking existing code that still references the legacy names.

Specifically:

1. Add `LegacyPlanId` union type for backward-compatibility references.
2. Add `PlanId` union type as the new canonical set.
3. Add `PLAN_ALIAS` mapping from legacy → canonical.
4. Add `normalizePlanId(id)` helper that maps any string to a canonical `PlanId` (unknown → `'free'`).
5. Update UI display labels: "Starter" → "Intro", "Elite" → "Premium".
6. Keep legacy string literals in `AiPlan` and `SubscriptionPlan` until a broader search-and-replace pass is scheduled — this avoids breaking the existing test suite and verifier logic in one shot.

## Consequences

**Positive:**
- UI reflects owner-approved naming immediately.
- New code can use canonical `PlanId` from day one.
- No data migration required (contract not deployed).
- Backward-compatible: `starter`/`elite` strings remain valid in legacy contexts.

**Negative / deferred work:**
- Two naming systems coexist temporarily; developers must use `normalizePlanId` at trust boundaries.
- A follow-up pass must replace all remaining `'starter'`/`'elite'` literals once the contract is deployed and all callers updated.
- `AiPlan` and `SubscriptionPlan` in `chain/types.ts` still include `'starter'`/`'elite'`; they should be replaced with `PlanId` in a later phase.

## Migration checklist (pre-contract-deployment)

- [x] `src/lib/subscription/types.ts` — `LegacyPlanId`, `PlanId`, `PLAN_ALIAS`, `normalizePlanId`
- [x] `src/app/api/subscription/plans/route.ts` — display names updated
- [x] `src/content/subscription.ts` — `PlanId` updated, matrix updated
- [x] `src/components/subscription/PlanComparison.tsx` — plan order updated
- [ ] `src/lib/chain/types.ts` → `SubscriptionPlan` — deferred (requires verifier update)
- [ ] `src/lib/ai/types.ts` → `AiPlan` — deferred (requires rate-limiter update)
- [ ] `src/lib/quota-limits.ts` — deferred (requires all callers updated)
