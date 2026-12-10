# P06 Report — Plans Alignment & Trial Engine

**Branch:** `upgrade/pro-redesign`  
**Date:** 2026-12-10  
**Status:** ✅ Complete

---

## Pre-flight baseline

- TypeScript: 1 error (missing `await` on `getStatus`/`checkQuota` in `mcp/handlers/subscription.ts`)
- Tests: 806 passing (before P06)
- Lint: 1 error (`AiPlan` imported but unused in `ai/rateLimiter.ts`)

---

## What was already in the working tree

The following files had been partially implemented by a previous workflow run:

| File | Status |
|------|--------|
| `src/lib/plans.ts` | Complete — PLAN_DISPLAY, planName, planSatisfies |
| `src/lib/entitlements/features.ts` | Complete — 6 premium features |
| `src/lib/entitlements/grantVerifier.ts` | Complete — HMAC grant create/verify |
| `src/lib/entitlements/trialEngine.ts` | Complete — consumeTrial, trialStatus |
| `src/lib/entitlements/gate.ts` | Complete — gatePremiumRoute |
| `src/lib/quota/dailyLedger.ts` | Complete — DailyQuotaLedger |
| `src/lib/counters/index.ts` | Complete — getCounterStore, createCounterStoreInstance |
| `src/app/api/trial/consume/route.ts` | Complete |
| `src/app/api/trial/status/route.ts` | Complete |

---

## Work done in this run

### 1. TypeScript fix
- `src/lib/mcp/handlers/subscription.ts`: added `await` to `mcpQuotaManager.getStatus()` and `checkQuota()` calls (both are async).

### 2. Lint fix
- `src/lib/ai/rateLimiter.ts`: removed unused `AiPlan` type import.

### 3. Plan naming — content updates
- `src/content/landing.ts`: renamed PRICING_TEASER plan entries from `starter`/`elite` to `intro`/`premium`, updated display names, added price/period/note fields.
- `src/app/(marketing)/pricing/page.tsx`: updated billing FAQ — "Starter plan" → "Intro plan".
- `src/lib/__tests__/landing.test.ts`: updated test from `PLAN_QUOTAS.elite` → `PLAN_QUOTAS.premium`.

### 4. TrialGate component
- `src/components/entitlements/TrialGate.tsx`: client component with:
  - **idle state**: blurred preview + "Try free · N left" chip
  - **loading state**: spinner overlay while calling `/api/trial/consume`
  - **open state**: renders children, shows brief "just unlocked" tooltip for 4s
  - **locked state**: blurred preview + honest locked overlay with plan requirement and "Planned — payments not live" label (no fake purchase button)
  - `useTrialGrant()` hook for subtree access to signed grant token
  - Feature description and lockedMessage from registry

### 5. Panel gates
- `HoldersPanel.tsx`: wrapped with `<TrialGate feature="terminal.holder_bubblemap">`
- `WhaleFeedPanel.tsx`: wrapped with `<TrialGate feature="terminal.whale_feed">`
- `RiskEvidencePanel.tsx`: AI section placeholder replaced with `<TrialGate feature="ai.deep_research">`

### 6. Trial engine tests
- `src/lib/__tests__/trial.test.ts`: 14 new tests covering:
  - Trial exhaustion (2 uses, 3rd rejected)
  - Concurrent consume via `Promise.all` (exactly 2 of 5 allowed)
  - Grant dedup within 10 min (re-open same resource, no extra use burned)
  - Paid plan bypass (pro plan → mode='plan', counters untouched)
  - Grant tamper (payload, signature, wrong feature, wrong resource, expired)
  - Counter outage / exhaustion fail-closed
  - trialStatus read with consumed counts

---

## Quality gate results

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | ✅ 0 errors |
| `npm run lint` | ✅ 0 errors (89 pre-existing warnings in unrelated files) |
| `npx vitest run` | ✅ 820 passed (806 existing + 14 new) |
| `npm run build` | ✅ PASS |

---

## Checklist verification

- [x] `src/lib/plans.ts`: PLAN_DISPLAY with Free/Intro/Pro/Premium
- [x] `src/lib/entitlements/features.ts`: 6 premium features registry
- [x] `src/lib/entitlements/grantVerifier.ts`: `verifyGrant(token, feature): boolean`
- [x] `src/app/api/trial/consume/route.ts`: POST, visitor ID + wallet, counter, 10-min dedup
- [x] `src/app/api/trial/status/route.ts`: GET, usage per feature
- [x] `src/components/entitlements/TrialGate.tsx`: "Try free N left" chip, blur+overlay, NO fake buy button
- [x] HoldersPanel gated with `feature='terminal.holder_bubblemap'`
- [x] WhaleFeedPanel gated with `feature='terminal.whale_feed'`
- [x] RiskEvidencePanel AI section with `feature='ai.deep_research'` placeholder
- [x] No user-facing "Starter" or "Elite" in content files
- [x] AI + MCP quotas using `getCounterStore()` via DailyQuotaLedger
- [x] HARD STOP: No payment code. All paid buttons show "Planned — payments not live". No fake subscriptions.

---

## Commits

1. `feat(plans)`: plan naming Free/Intro/Pro/Premium, update landing and pricing copy
2. `feat(entitlements)`: feature registry, trial engine, grant verifier, daily quota ledger
3. `feat(ui)`: TrialGate component, gate HoldersPanel/WhaleFeedPanel/RiskEvidencePanel AI section
4. `feat(quota)`: unified AI+MCP daily quota counters via DailyQuotaLedger; fix async getStatus/checkQuota
5. `test`: trial engine tests (exhaustion, concurrent, dedup, paid bypass, grant tamper)
