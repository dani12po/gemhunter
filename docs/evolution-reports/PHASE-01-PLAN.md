# PHASE 01 — PLAN

**Branch:** upgrade/pro-redesign  
**HEAD at start:** 393a6d0  
**Date:** 2026-12-09  

## Scope

Baseline capture + security/quality remediations from GH-A01 through GH-A16.  
No new features, no database additions, no mainnet deployments.

## Files to be touched

| File | Reason |
|---|---|
| `src/app/api/ai/analyze/route.ts` | GH-A01, GH-A02: replace local IP helper, add 401 on invalid Bearer |
| `src/lib/__tests__/aiAnalyzeSecurity.test.ts` | New tests for A01/A02 (TDD: fail first) |
| `src/lib/chain/detectAddress.ts` | GH-A05: new module for address namespace detection |
| `src/app/api/market/token/[address]/route.ts` | GH-A05: reject EVM addresses explicitly |
| `src/lib/__tests__/detectAddress.test.ts` | New tests for A05 (TDD: fail first) |
| `src/lib/scanner/riskAnalyzer.ts` | GH-A07: basis-points precision for top10HolderPercent |
| `docs/UNIT_ECONOMICS.md` | GH-A13: fix MRR arithmetic ($1,494.05) |
| `README.md` | GH-A15, GH-A16: remove MIT claim, add multi-chain positioning |
| `docs/KNOWN_LIMITATIONS.md` | Add GH-A03, GH-A04, GH-A10, GH-A11 items |
| `docs/evolution-reports/PHASE-01-BASELINE.md` | Baseline report (this run) |
| `docs/evolution-reports/PHASE-01-REMEDIATION.md` | Remediation matrix + fix summary |

## Files NOT to be touched

- `docs/prompt-pack/` (old prompt pack — read-only)
- `docs/GEMHUNTER_PROMPT_PACK/` (read-only)
- Any database files (no DB in project by design)
- Any chain/wallet deployment scripts

## Decision: Fix D (GH-A09 CSV injection)

`src/hooks/useScanner.ts` already contains `sanitizeCsvCell()` with formula-injection escaping (SEC-11 / GH-S11). This was fixed in the previous prompt pack (P06). Status: **ALREADY FIXED** — commit will be skipped, finding marked FIXED in remediation matrix.

## Quality gate targets (carry-forward from HEAD 393a6d0)

- tsc: 0 errors
- lint: 0 errors (warnings OK)
- vitest: ≥427 tests pass
- build: noted pre-existing failure at `/legal/terms` (Element type invalid) — this is a pre-existing build issue unrelated to this phase's changes; will be documented if it persists

## Order of operations

1. Write BASELINE.md (this file is the PLAN)
2. Write failing tests for Fix A (GH-A01/A02)
3. Implement Fix A
4. Write failing tests for Fix B (GH-A05)
5. Implement Fix B
6. Write failing tests for Fix C (GH-A07)
7. Implement Fix C
8. Skip Fix D (already done)
9. Implement Fix E (docs-only MRR)
10. Implement Fix F (README/LICENSE)
11. Update KNOWN_LIMITATIONS.md
12. Run quality gate
13. Write REMEDIATION.md
