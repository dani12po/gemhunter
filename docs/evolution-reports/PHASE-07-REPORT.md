# PHASE-07: Identity, Membership & Global Quota — Report

**Branch:** upgrade/pro-redesign  
**Date:** 2026-12-09  
**Status:** ✅ COMPLETE (design/interfaces/tests only — no deployment)

---

## Summary

Phase 07 delivered the architecture, interfaces, ADRs, threat models, and tests for the linked-wallet identity model, plan naming migration, and global quota ledger. No contracts were deployed, no billing was activated, and no canonical chain was selected without owner approval.

---

## Quality gate results

| Gate | Result | Notes |
|---|---|---|
| `tsc --noEmit` | ✅ 0 errors | |
| `npm run lint` | ✅ 0 errors | 89 pre-existing warnings (not in Phase 07 files) |
| `npm test` | ⚠️ 680/681 passing | 1 pre-existing failure (`landing.test.ts > getMarketSummary stub`) — existed before Phase 07 (baseline had 11 failures) |
| `npm run build` | ⚠️ Build error on `/legal/privacy` | Pre-existing failure from Phase 06 — not introduced by Phase 07 |

**New tests added:** 58 (all passing)  
**Total tests:** 681 (680 passing, 1 pre-existing failure)

---

## Files created

### ADRs
- `docs/architecture/adr/ADR-009-plan-naming-migration.md` — ACCEPTED: maps starter→intro, elite→premium
- `docs/architecture/adr/ADR-010-canonical-accounting-chain.md` — OPEN: compares Solana vs EVM L2 vs custom chain vs hybrid; deferred to owner

### Threat models
- `docs/architecture/threat-model/payment-verification.md` — 8 threats documented (T-01 through T-08)

### Identity module
- `src/lib/identity/types.ts` — `WalletIdentifier`, `GemHunterIdentity`, `WalletLinkChallenge`, `formatWalletId`, `parseWalletId`
- `src/lib/identity/challengeBuilder.ts` — `buildLinkChallenge`, `buildUnlinkChallenge`, `formatChallengeMessage`
- `src/lib/identity/threatModel.ts` — Wallet linking threat model (comment/doc file, no runtime exports)

### Quota module
- `src/lib/quota/types.ts` — `QuotaConsumeRequest`, `QuotaConsumeResult`, `QuotaLedger`, `QUOTA_UNAVAILABLE`
- `src/lib/quota/inMemoryLedger.ts` — `InMemoryQuotaLedger` (TEMPORARY — clearly marked)
- `src/lib/quota/quotaService.ts` — `QuotaService` singleton, fail-closed for paid plans

### Tests
- `src/lib/__tests__/identity.test.ts` — 32 tests (formatWalletId, parseWalletId, buildLinkChallenge, buildUnlinkChallenge, formatChallengeMessage, normalizePlanId, PLAN_ALIAS)
- `src/lib/__tests__/quota.test.ts` — 26 tests (allow/deny, replay protection, reset, concurrency, fail-closed, QUOTA_UNAVAILABLE)

## Files modified

### Plan naming (additive only)
- `src/lib/subscription/types.ts` — Added `LegacyPlanId`, `PlanId`, `PLAN_ALIAS`, `normalizePlanId`
- `src/lib/ai/types.ts` — Added clarifying comment on `AiPlan` and migration path
- `src/app/api/subscription/plans/route.ts` — Display names: "Starter"→"Intro", "Elite"→"Premium"
- `src/content/subscription.ts` — Added clarifying comment on local `PlanId` type

---

## Decisions made

### Naming migration (ADR-009) — ACCEPTED
- `starter` → `intro`, `elite` → `premium` in display names and new canonical types
- Legacy names kept in `AiPlan` and `SubscriptionPlan` for backward compat
- `normalizePlanId()` helper maps legacy → canonical at trust boundaries

### Canonical chain (ADR-010) — OPEN (owner must decide)
Engineering recommendation: Solana (Option A) or Hybrid (Option D — in-memory for free, Solana for paid). No chain selected; no contract deployed.

---

## Pending owner decisions

1. **ADR-010**: Which chain is the canonical quota ledger? (Solana / EVM L2 / hybrid)
2. **ADR-010**: Will the platform sponsor Solana tx fees for quota calls, or will users pay?
3. **Contract audit**: Subscription contract must be independently audited before any paid plan activation.
4. **Payment verification threat model**: Must be reviewed by an independent security auditor.

---

## Known limitations

- `InMemoryQuotaLedger` is explicitly temporary; not suitable for production. Clearly marked in code.
- `SubscriptionPlan` in `chain/types.ts` and `AiPlan` in `ai/types.ts` still use `'starter'`/`'elite'` — full migration deferred to a later pass once the contract is deployed.
- Build failure on `/legal/privacy` is pre-existing from Phase 06; not introduced by Phase 07.
- `landing.test.ts > getMarketSummary stub` failure is pre-existing from Phase 06.

---

## Hard stop confirmation

✅ No contracts deployed  
✅ No transactions sent  
✅ No billing activated  
✅ No canonical chain selected without owner approval  
✅ No private keys or seed phrases stored anywhere  
✅ No paid plans enabled  
