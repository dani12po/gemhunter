# PHASE 01 — REMEDIATION

**Branch:** upgrade/pro-redesign  
**Base commit:** 393a6d0  
**Phase commits:** c071b98, 37c3cae, 01ebfc9, c8141af, 92ca94d, 0e6bf5a  
**Date:** 2026-12-09  

## Finding Matrix

| ID | Severity | Status | File:Line | Priority | Action |
|---|---|---|---|---|---|
| GH-A01 | HIGH | ✅ FIXED | `src/app/api/ai/analyze/route.ts` | P1 | Replaced `getClientIpForAnalyze` (naive x-forwarded-for[0]) with shared `getClientIp()` from `rateLimit.ts` |
| GH-A02 | HIGH | ✅ FIXED | `src/app/api/ai/analyze/route.ts` | P1 | Invalid/expired Bearer → 401; removed walletAddress body fallback as quota key |
| GH-A03 | HIGH | 📝 DOCUMENTED | `src/lib/ai/rateLimiter.ts` | P2 | In-memory per-instance; noted in KNOWN_LIMITATIONS #25; requires on-chain quota ledger (Phase 08) |
| GH-A04 | HIGH | 📝 DOCUMENTED | `src/lib/subscription/verifier.ts` | P2 | Program still mock; noted in KNOWN_LIMITATIONS #26 |
| GH-A05 | HIGH | ✅ FIXED | `src/lib/chain/detectAddress.ts` (new); `src/app/api/market/token/[address]/route.ts` | P1 | New `detectAddressNamespace()` module; EVM → 422 CHAIN_NOT_SUPPORTED |
| GH-A06 | MEDIUM | ⏭ DEFERRED | `src/lib/market/dexscreener.ts` | P3 | Provider abstraction/provenance is Phase 03 work |
| GH-A07 | MEDIUM | ✅ FIXED | `src/lib/scanner/riskAnalyzer.ts:279` | P2 | Basis-points arithmetic: `(sum * 10000n) / supply / 100`; 1/1000 → 0.10% not 0 |
| GH-A08 | MEDIUM | ⏭ DEFERRED | `src/lib/scanner/riskAnalyzer.ts` | P3 | Liquidity lock unknown (already documented); no behavior change needed |
| GH-A09 | MEDIUM | ✅ PRE-FIXED | `src/hooks/useScanner.ts:28-40` | P2 | `sanitizeCsvCell()` already present (fixed in P06); no action needed |
| GH-A10 | MEDIUM | 📝 DOCUMENTED | `src/middleware.ts` | P2 | CSP still Report-Only; noted in KNOWN_LIMITATIONS #27; requires staging monitoring |
| GH-A11 | MEDIUM | 📝 DOCUMENTED | `e2e/` | P3 | E2E/Lighthouse not in CI; noted in KNOWN_LIMITATIONS #28 |
| GH-A12 | MEDIUM | ⏭ ACCEPTED | `package.json` / lockfile | P3 | 27 vulns (0 critical, 4 high, 23 moderate); accepted risk per SECURITY_FINDINGS.md |
| GH-A13 | MEDIUM | ✅ FIXED | `docs/UNIT_ECONOMICS.md` | P2 | 60×$4.99 + 35×$19.99 + 5×$99 = $1,494.05 (not $1,397.60); all scenario rows recalculated |
| GH-A14 | MEDIUM | ⏭ DEFERRED | `docs/UNIT_ECONOMICS.md` | P4 | Zero-cost-first vs Vercel Pro cost — business planning, not Phase 01 |
| GH-A15 | LOW | ✅ FIXED | `README.md` | P3 | Removed MIT claim; now reads `UNLICENSED (see package.json)` |
| GH-A16 | LOW | ✅ FIXED | `README.md` | P3 | Added: "Currently Solana-first, evolving toward Universal Multi-Chain Crypto Intelligence Platform." |

## Fix Details

### Fix A — GH-A01, GH-A02 (commit c071b98)

**Files changed:**
- `src/app/api/ai/analyze/route.ts`
- `src/lib/__tests__/aiAnalyzeSecurity.test.ts` (new, 6 tests)

**What changed:**
1. Removed local `getClientIpForAnalyze()` function (read `x-forwarded-for[0]` blindly).
2. Imported `getClientIp` from `@/lib/security/rateLimit` (uses `TRUST_PROXY` / `TRUSTED_PROXY_HOPS` env-driven trust model).
3. If `Authorization: Bearer <proof>` is present but `verifyProof()` returns null → returns `401 { error: 'invalid_or_expired_proof' }`. No silent downgrade.
4. If no auth header → uses IP quota only. `walletAddress` body field is no longer used as quota key.

**Tests (TDD, written before implementation):**
- invalid Bearer → 401 ✅
- expired Bearer → 401 ✅
- malformed Bearer → 401 ✅
- valid Bearer → 200 ✅
- no auth → 200 (IP quota) ✅
- no auth + walletAddress body → 200 (not 401) ✅

---

### Fix B — GH-A05 (commit 37c3cae)

**Files changed:**
- `src/lib/chain/detectAddress.ts` (new)
- `src/lib/__tests__/detectAddress.test.ts` (new, 15 tests)
- `src/app/api/market/token/[address]/route.ts`

**What changed:**
1. New pure module `detectAddressNamespace(address: string): 'evm' | 'solana' | 'unknown'`.
   - EVM: `/^0x[0-9a-fA-F]{40}$/`
   - Solana: `/^[1-9A-HJ-NP-Za-km-z]{32,44}$/` (base58 alphabet, 32–44 chars, no 0x prefix)
   - else: `'unknown'`
2. `GET /api/market/token/[address]`: EVM address → `422 { error: 'CHAIN_NOT_SUPPORTED' }`.

**Tests (TDD, written before implementation):** 15 passing.

---

### Fix C — GH-A07 (commit 01ebfc9)

**Files changed:**
- `src/lib/scanner/riskAnalyzer.ts` (analyzeTokenRiskV2 concentration block)
- `src/lib/__tests__/riskAnalyzer.test.ts` (4 new tests appended)

**What changed:**
```typescript
// BEFORE (integer precision loss):
const top10Pct = Number((top10Sum * 100n) / supply);
// 1/1000 → (1n * 100n) / 1000n = 0 (WRONG)

// AFTER (basis-points):
const top10Pct = Number((top10Sum * 10000n) / supply) / 100;
// 1/1000 → (1n * 10000n) / 1000n = 10 → 10/100 = 0.10 (CORRECT)
```

Description strings updated to use `toFixed(2)` for 2-decimal display.

**Tests (TDD, written before implementation):** 4 new tests, all passing.

---

### Fix D — GH-A09 (commit skipped — pre-fixed)

`sanitizeCsvCell()` already present at `src/hooks/useScanner.ts:28–40` (fixed in P06).  
Status: **ALREADY FIXED** — no code change needed.

---

### Fix E — GH-A13 (commit c8141af)

**Files changed:** `docs/UNIT_ECONOMICS.md`

**What changed:**
- Scenario table row for 100 subscribers: `$1,397.60` → `$1,494.05`
- Scenario rows for 500/1000/5000 subscribers recalculated from formula `4.99×S + 19.99×P + 99×E`
- Break-even table: Gross MRR updated to `$1,494.05`; operating result recalculated to `+$179.59`
- Stress scenario 6a: pre-churn Gross MRR corrected to `$7,470.25`

---

### Fix F — GH-A15, GH-A16 (commit 92ca94d)

**Files changed:** `README.md`

**What changed:**
- License section: `MIT` → `UNLICENSED (see package.json)` (matches `package.json "license": "UNLICENSED"`)
- Added sentence: "Currently Solana-first, evolving toward Universal Multi-Chain Crypto Intelligence Platform."

---

## Quality Gate — Final

| Check | Result | Detail |
|---|---|---|
| tsc | ✅ 0 errors | `npx tsc --noEmit` clean |
| lint | ✅ 0 errors | 86 warnings (up from 78 — from new test files with `any` casts), 0 errors |
| vitest | ✅ 452/452 | 427 original + 25 new (6 aiAnalyzeSecurity + 15 detectAddress + 4 riskAnalyzer precision) |
| build | ❌ pre-existing | `/legal/terms` Element type invalid — pre-existing, not introduced by Phase 01 |
| scan-secrets | ✅ PASS | No secrets detected |
| check-no-raw-hex | ✅ PASS | 244 files scanned |
| npm audit | ⚠ 27 vulns | 0 critical, 4 high, 23 moderate — accepted per SECURITY_FINDINGS.md |
| git status | ✅ clean | Only untracked: .kiro/, prompt packs, docs/evolution-reports/ (committed next) |

## Notes

- Build failure at `/legal/terms` is a pre-existing regression from a previous phase (component import returns undefined). It is NOT introduced or worsened by Phase 01. Investigating and fixing it is out of Phase 01 scope.
- Lint warning count increased by 8 (from 78 to 86) because new test files use `as any` casts for mock objects — this is acceptable in test code and consistent with existing test file patterns.
- The `walletAddress` body field in `/api/ai/analyze` can still be sent in the request body (for type='wallet' analysis), but it is no longer accepted as a quota key. This is a security hardening, not a breaking behavioral change.
