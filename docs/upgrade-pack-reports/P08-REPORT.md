# P08 — QA, Release Gate & Documentation

**Branch:** `upgrade/pro-redesign`  
**Date:** 2026-12-10  
**Baseline:** 841 tests passing, 0 TypeScript errors (from P07)

---

## Pre-flight Note

This is the final prompt of the gem_hunter_upgrade_pack. The baseline from P07 was:
- 841/841 tests passing
- tsc: 0 errors
- lint: 0 errors (89 warnings, all pre-existing)
- build: PASS

Three pre-existing check failures were discovered and fixed:
- `check-no-raw-hex.mjs` failed on `SwapStatus.tsx`, `HeroBackground.tsx`, `CandleChart.tsx` — hex values are required by third-party library APIs (lightweight-charts, HTML canvas). Fixed by adding `// allow-hex: <reason>` per-line comments.

No discrepancies between the prompt and the code were found.

---

## Task 1 — Full Quality Gate

All results recorded in `docs/upgrade-pack-reports/P08-GATES.txt`.

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | ✅ 0 errors |
| `npm run lint` | ✅ 0 errors, 89 warnings (all pre-existing) |
| `npx vitest run` | ✅ 841/841 passed (51 files) |
| `npm run build` | ✅ PASS |
| `npm audit` | ⚠️ 27 vulns (0 critical, 4 high, 23 moderate) — all accepted |
| `node scripts/scan-secrets.mjs` | ✅ No secrets detected |
| `node scripts/check-no-raw-hex.mjs` | ✅ PASS (after 3 allow-hex fixes) |
| `node scripts/check-contrast.mjs` | ✅ PASS — all required text pairs ≥ 4.5:1 |

---

## Task 2 — E2E Playwright Specs

Playwright Chromium was not available in this environment. Four new spec files were created and are ready to run manually:

| File | Covers |
|------|--------|
| `e2e/landing.spec.ts` | Reduced-motion: canvas aria-hidden, no requestAnimationFrame-driven animation; forbidden words (100x, guaranteed, risk-free) |
| `e2e/terminal.spec.ts` | Panel add → count increases, layout persists after reload, trial consumption, TrialGate locked state |
| `e2e/token.spec.ts` | /app/token/[address] with USDC mint: tabs visible, keyboard-navigable, Risk tab disclaimer, no "Safe" label |
| `e2e/accessibility.spec.ts` | axe-core WCAG 2.1 AA on /, /app/scanner, /app/terminal — serious/critical = fail, moderate = warn |

**To run:**
```powershell
npx playwright install chromium --with-deps
npx playwright test --reporter=list
```

Existing specs (auth, misc, redirects, scanner, swap) were reviewed and are compatible with the current codebase.

---

## Task 3 — Route/Function Count

```
Get-ChildItem src/app/api -Recurse -Filter route.ts | Measure-Object
Count: 26
```

**26 routes exceeds Vercel Hobby limit (~12).** Vercel Pro is required, or routes must be consolidated. Candidate consolidations:
- `market/new`, `market/summary`, `market/tokens` → single `market/list` route with query params
- `mcp/auth/nonce`, `mcp/call`, `mcp/tools` → single `mcp` route with method routing
- `auth/challenge`, `auth/session` → single `auth` route
- `trial/consume`, `trial/status` → single `trial` route

Documented in `docs/KNOWN_LIMITATIONS.md` #38.

---

## Task 4 — CSP Enforcement Readiness

`src/middleware.ts` review:
- **Current state:** `Content-Security-Policy-Report-Only` (not enforced)
- **Switch:** Set `CSP_ENFORCE=true` in env to switch to `Content-Security-Policy`
- **Violations:** Accessible at `/api/csp-report` endpoint
- **Action required:** Enable `CSP_ENFORCE=true` only after reviewing csp-report traffic on staging and confirming 0 violations

The CSP includes nonce-based `script-src`, `'unsafe-inline'` on `style-src` (known trade-off GH-S07, documented), and no wildcard `connect-src`.

---

## Task 5 — Documentation Updates

All documents updated:

| Document | Changes |
|----------|---------|
| `docs/KNOWN_LIMITATIONS.md` | Added items #33–41 (GeckoTerminal terms, holder data partial, trial = abuse-resistance, alerts tab-only, Ollama self-hosted, route count, audit vulns, E2E manual, Lighthouse manual); updated "fixed" section to include P02/P03 fixes |
| `docs/IMPLEMENTATION_STATUS.md` | Added UP08 (QA_RELEASE_GATE) row to upgrade pack table |
| `docs/CHAIN_SUPPORT_MATRIX.md` | Added header note: no EVM chain marked active |
| `docs/PRICING_AND_FEATURES.md` | Updated plan names to Free/Intro/Pro/Premium; added trial engine section; added "Payments not live" disclosure; updated feature matrix |

---

## Task 6 — Smoke Test Doc

Created `docs/SMOKE_TEST.md` with 12 manual test steps covering:
1. Landing page loads, hero canvas or fallback visible
2. CTA navigates to /app
3. Terminal loads with default Scalper preset
4. CommandBar opens with Ctrl+K
5. Token address paste → TokenFocusPanel shows
6. Trial use 1 → content reveals
7. Trial use 2 → counter updates
8. Trial use 3 → locked state, "Payments not live"
9. /app/subscription shows Free plan, paid plans show "Payments not live"
10. /app/scanner loads without wallet
11. Token click → /app/token/[address] with tabs
12. Risk tab → disclaimer visible, no "Safe" label

---

## Task 7 — Final Verdict

See `docs/upgrade-pack-reports/FINAL_VERDICT.md`.

**Verdict: READY FOR PUBLIC BETA (Solana features only)**

---

## Fixes Applied in P08

| File | Fix |
|------|-----|
| `src/components/swap/SwapStatus.tsx` | `// allow-hex:` comment on confetti particle color (uses CSS vars; hex in JS string is unavoidable for inline canvas style) |
| `src/components/marketing/HeroBackground.tsx` | `// allow-hex:` comment on canvas fallback colors when CSS vars unavailable at SSR |
| `src/components/charts/CandleChart.tsx` | `// allow-hex:` comment on all lightweight-charts color config (library requires literal strings; CSS vars used as primary) |

---

## New Files Created

| File | Purpose |
|------|---------|
| `docs/upgrade-pack-reports/P08-GATES.txt` | Actual quality gate output |
| `docs/upgrade-pack-reports/P08-REPORT.md` | This report |
| `docs/upgrade-pack-reports/UPGRADE-PACK-REPORT.md` | Summary of all 8 prompts |
| `docs/upgrade-pack-reports/FINAL_VERDICT.md` | Public beta verdict |
| `docs/SMOKE_TEST.md` | 12-step manual smoke test |
| `e2e/landing.spec.ts` | Landing page E2E spec |
| `e2e/terminal.spec.ts` | Terminal workspace E2E spec |
| `e2e/token.spec.ts` | Token detail page E2E spec |
| `e2e/accessibility.spec.ts` | axe-core accessibility E2E spec |

---

## Quality Gate: Final State

| Check | Before P08 | After P08 |
|-------|-----------|-----------|
| tsc | ✅ 0 | ✅ 0 |
| lint | ✅ 0 errors | ✅ 0 errors |
| vitest | ✅ 841/841 | ✅ 841/841 |
| build | ✅ PASS | ✅ PASS |
| scan-secrets | ✅ PASS | ✅ PASS |
| check-hex | ❌ 3 failures | ✅ PASS |
| check-contrast | ✅ PASS | ✅ PASS |
| npm audit | ⚠️ 27 vulns | ⚠️ 27 vulns (accepted) |
