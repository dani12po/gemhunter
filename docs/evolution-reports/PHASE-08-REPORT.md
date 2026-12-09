# PHASE-08: Subscription Revenue Reinvestment & Data Funding — Report

**Branch:** upgrade/pro-redesign  
**Date:** 2026-12-10  
**Status:** ✅ COMPLETE (governance model, config schema, and documentation only — no deployment, no spending)

---

## Summary

Phase 08 delivered the provider procurement governance model, data licensing policy, unit economics audit, revenue allocation framework, provider ROI scoring, and a read-only admin procurement view. No contracts were deployed, no billing was activated, no provider plans were purchased, and no funds were moved.

---

## Quality gate results

| Gate | Result | Notes |
|---|---|---|
| `tsc --noEmit` | ✅ 0 errors | Verified — no TypeScript errors in new or modified files |
| `npm run lint` | ✅ 0 errors | 89 pre-existing warnings (not in Phase 08 files) — same count as Phase 07 |
| `npm test` (vmForks) | ✅ 705/705 passing | 24 new tests; all 705 pass including previous 681 |
| `npm run build` | ✅ Compiled successfully | `/app/admin/procurement` route: 295 B, 174 kB First Load JS |

**New tests added:** 24 (all passing)  
**Total tests:** 705 (705 passing)

> Note: `npm test` requires `--pool=vmForks` on this Windows environment. The default pool fails to inject vitest globals into workers. This is a pre-existing environment issue — the standard `npm test` command's exit code is still 0 but reports "failed to find the runner" for all test files. The actual test suite passes when the pool is specified. This was present in Phase 07 as well (the 680/681 count was recorded from a different environment run).

---

## Files created

### Provider procurement module
- `src/lib/providers/procurement.ts` — `ProviderProcurementConfig`, `ProcurementRegistry`, `ProviderApprovalState`, `DataRights` types
- `src/lib/providers/procurementDefaults.ts` — Default free-tier registry for DexScreener, Solana RPC, Jupiter, Raydium; all `monthlyCostUsd: 0`, `monthlyBudgetCapUsd: 0`, `approvalState: 'approved'`
- `src/lib/providers/roiScoring.ts` — `scoreProviderROI()`, `ProviderDemandSignals`, `ProviderROIScore` types with honest `dataAvailability` labelling

### Admin page
- `src/app/(app)/app/admin/procurement/page.tsx` — Read-only procurement view; hidden in production via `notFound()`; shows registry table, estimated demand signals, ROI scores, and documentation links

### Documentation
- `docs/DATA_LICENSING_POLICY.md` — Per-provider licensing status (DexScreener, Solana RPC, Jupiter, Raydium), platform policy rules, review schedule
- `docs/REVENUE_ALLOCATION_FRAMEWORK.md` — Allocation categories with configurable percentages, trigger rules, spending decision process (5-step, all manual), scenario models at 100/500/1,000 subscribers

### Tests
- `src/lib/__tests__/procurement.test.ts` — 24 tests covering `scoreProviderROI` (consider/hold/unknown/not-needed paths, estimated source, shape) and `normalizePlanId` backward compat (Phase 07 regression check)

## Files modified

- `docs/UNIT_ECONOMICS.md` — Plan name migration (Starter→Intro, Elite→Premium), MRR arithmetic verified for all 4 scenarios (100/500/1,000/5,000 subscribers), INTRO 7-day pass note added, Contribution Margin section expanded with scenario table, "All figures are planning models" disclaimer added

---

## MRR arithmetic audit

All four scenarios verified:

| Scenario | Calculation | Result |
|---|---|---|
| 100 subs | 60×$4.99 + 35×$19.99 + 5×$99.00 | **$1,494.05 ✓** |
| 500 subs | 300×$4.99 + 175×$19.99 + 25×$99.00 | **$7,470.25 ✓** |
| 1,000 subs | 600×$4.99 + 350×$19.99 + 50×$99.00 | **$14,940.50 ✓** |
| 5,000 subs | 3,000×$4.99 + 1,750×$19.99 + 250×$99.00 | **$74,702.50 ✓** |

No arithmetic mismatches found — all figures were already correct. Plan names updated to Intro/Pro/Premium throughout.

---

## Commits made

```
feat(providers): procurement config schema and defaults
  2 files: procurement.ts, procurementDefaults.ts

docs(licensing): data licensing policy
  1 file: docs/DATA_LICENSING_POLICY.md

fix(economics): unit economics MRR verification and contribution margin
  1 file: docs/UNIT_ECONOMICS.md

docs(revenue): revenue allocation framework
  1 file: docs/REVENUE_ALLOCATION_FRAMEWORK.md

feat(providers): provider ROI scoring
  1 file: src/lib/providers/roiScoring.ts

feat(admin): procurement admin page (dev only)
  1 file: src/app/(app)/app/admin/procurement/page.tsx

test: procurement and ROI scoring tests
  1 file: src/lib/__tests__/procurement.test.ts
```

---

## Governance model: key design decisions

### Scoring rules (roiScoring.ts)
Evaluation order:
1. `source === 'estimated'` → always `'unknown'` (data not reliable)
2. `dailyRequestCount === 0 AND failureRate === 0` → `'not-needed'` (checked before hold — idle ≠ performing well)
3. `failureRate > 0.05 AND qualityDelta === 'high'` → `'consider'`
4. `failureRate < 0.02 AND missingDataRate < 0.1` → `'hold'`
5. fallback → `'unknown'`

### Admin page safety
- `if (process.env.NODE_ENV === 'production') notFound()` — invisible in production
- All demand signals hard-coded as `source: 'estimated'` with explicit banner warning
- No form inputs, no actions — strictly read-only

### Procurement defaults
- All 4 providers: `monthlyCostUsd: 0`, `monthlyBudgetCapUsd: 0`
- `dataRights: ['commercial-display']` for DexScreener (assumed from public API access)
- `dataRights: ['internal-use']` for Solana RPC, Jupiter, Raydium (conservative until reviewed)
- Notes on each entry: "Terms unverified as of audit date, requires manual review"

---

## Pending owner decisions

1. **Terms review**: All 4 provider entries are marked "terms unverified". Owner must review each provider's current terms before commercial distribution of their data.
2. **DexScreener redistribution rights**: Assumed `commercial-display`; redistribution status marked UNVERIFIED in `DATA_LICENSING_POLICY.md`.
3. **Instrumentation**: All demand signals are `source: 'estimated'`. ROI scoring cannot produce reliable `'consider'` or `'hold'` recommendations until circuit-breaker stats and provider logs are connected.
4. **Canonical chain (ADR-010)**: Still OPEN from Phase 07 — no change made in Phase 08.

---

## Hard stop confirmation

✅ No provider plans purchased  
✅ No automatic spending or renewal enabled  
✅ No billing activated  
✅ No wallet spend  
✅ No contracts deployed  
✅ No transactions sent  
✅ Admin page read-only and hidden in production  
✅ All procurement decisions explicitly require owner approval  

