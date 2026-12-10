# P01 — Repo Hygiene, Security Foundations & Durable Counters
**Date:** 2026-12-10  
**Branch:** upgrade/pro-redesign  
**Baseline tests:** 705 (43 files) | **After P01:** 724 (45 files)  
**TypeScript errors before / after:** 0 / 0  
**Lint errors before / after:** 0 / 0  
**Build before / after:** PASS / PASS

---

## Pre-flight findings

| Check | Result |
|---|---|
| `.env.local` tracked? | No — only `.env.local.example` is tracked |
| `*.tsbuildinfo` tracked? | No |
| `build-*.txt` tracked? | No |
| `scan-secrets.mjs` | No secrets detected |
| `src/lib/counters/` exists? | No — created in this prompt |
| `src/lib/security/visitorId.ts` exists? | No — created in this prompt |
| `CSP_ENFORCE` env flag? | No — added in this prompt |
| `scripts/make-clean-zip.mjs` exists? | No — created in this prompt |
| Risk score +20 bug in scoring.ts? | Already fixed by Evolution Pack phase 06. Stale comments and landing.ts text updated. |

---

## Tasks — what was done vs skipped

### Task 1 — Hygiene ✅ Done (partially pre-existing)

**Already done:**
- `.env.local` is in `.gitignore` and not tracked.
- `*.tsbuildinfo` and `build-*.txt` are in `.gitignore` and not tracked.
- `scan-secrets.mjs` exists and reports clean.

**Newly done:**
- Created `scripts/make-clean-zip.mjs`: builds a clean ZIP excluding `node_modules`, `.next`, `.env*` (except `.env.local.example`), `*.tsbuildinfo`, `build-*.txt`, `.git`, `coverage`, `playwright-report`.
- Added `"pack:clean": "node scripts/make-clean-zip.mjs"` to `package.json` scripts.

**⚠️ Owner action required:**  
Rotate `SUBSCRIPTION_VERIFIER_SECRET` if the same value used in the shared zip has ever been deployed anywhere outside local dev. The value itself is not printed here. Generate a new one with:
```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Task 2 — Durable Counter Service ✅ Done (new)

Created `src/lib/counters/`:

| File | Purpose |
|---|---|
| `types.ts` | `CounterStore` interface: `incrementIfBelow`, `get`, `isDurable` |
| `inMemoryStore.ts` | In-process fallback; `isDurable() = false`; lazy expiry prune |
| `upstashStore.ts` | Upstash Redis; `isDurable() = true`; atomic Lua EVAL (no read-then-write race) |
| `index.ts` | `getCounterStore()` factory; selects Upstash if `UPSTASH_REDIS_REST_URL` is set, else in-memory with a production warning |

New test file: `src/lib/__tests__/counters.test.ts` — 10 tests covering increment, limit enforcement, window expiry, different-key independence, durability flag.

**Note:** The existing `src/lib/quota/` module (QuotaLedger / InMemoryQuotaLedger) was **not removed** — it has passing tests and a different interface contract. The new `CounterStore` is the primitive layer for trial/quota counting going forward (used by P06 trial engine). Migration of AI quota from the old ledger to CounterStore is scoped to P06 to avoid a breaking refactor in P01.

### Task 3 — Visitor ID ✅ Done (new)

Created `src/lib/security/visitorId.ts`:
- HMAC-SHA-256 signed httpOnly cookie, name `vh_id`, `SameSite=Lax`, 90-day rolling.
- New env var: `VISITOR_COOKIE_SECRET` (optional in dev, absent-in-production causes fail-closed: returns `null`).
- `resolveVisitorId(request)`: returns `{ id, setCookieHeader? }` or `null`.
- `hashIp(ip)`: coarse, process-salted hash for secondary rate limiting. Never logs raw IP.
- Fail-closed: missing secret in production → return `null` → callers fall back to IP-hash key.

New test file: `src/lib/__tests__/visitorId.test.ts` — 9 tests covering cookie issuance, re-use, tampering, dev fallback, production fail-closed.

**Note:** Wiring `visitorId` into `/api/ai/analyze/route.ts` as the quota key is scoped to P06 (trial engine), which needs both the visitor ID and the counter store together. The route currently uses `getClientIp()`. The new module is ready for P06 to consume.

### Task 4 — CSP Enforce Flag ✅ Done (new)

- Added `CSP_ENFORCE` to `src/lib/env/server.ts` schema (boolean, `false` default via transform).
- Updated `src/middleware.ts`: if `CSP_ENFORCE=true`, sets `Content-Security-Policy` (enforced); otherwise sets `Content-Security-Policy-Report-Only` (current behaviour preserved).
- Added CSP enforcement switch procedure to `docs/DEPLOYMENT_CHECKLIST.md`.
- Added `CSP_ENFORCE=false` to `.env.local.example` with documentation.

Default is `false` — no behaviour change until the owner explicitly sets `CSP_ENFORCE=true`.

### Task 5 — Risk Score Honesty ✅ Already done (Evolution Pack phase 06) + stale text fixed

The `+20 points` liquidity lock penalty was removed in Evolution Pack phase 06 (`GH-F07`).
`calculateRiskScore` in `src/lib/scoring.ts` correctly treats liquidity lock as a flag-only entry in `missingData` with zero score impact.

**Stale text fixed in this prompt:**
- `src/lib/__tests__/scoring.test.ts`: removed stale comment `// liquidityLockEvidence always adds 20`.
- `src/lib/__tests__/ai.test.ts`: updated fixture string `'No liquidity lock evidence (+20pts)'` → `'Liquidity lock: unknown (flag only, no score impact)'`.
- `src/content/landing.ts`: updated disclaimer from `"(20-point conservative penalty applied)"` → `"(shown as 'unknown' flag, no score impact)"`.

### Task 6 — Update .env.local.example ✅ Done

Added two new sections to `.env.local.example`:
- `VISITOR_COOKIE_SECRET` with generation instructions.
- `CSP_ENFORCE=false` with documentation of the enforce procedure and a reference to `DEPLOYMENT_CHECKLIST.md`.

---

## Quality gate

| Gate | Status |
|---|---|
| `npx tsc --noEmit` | ✅ 0 errors |
| `npm run lint` | ✅ 0 errors (89 pre-existing warnings, unchanged) |
| `npx vitest run` | ✅ 724 passed / 45 files (was 705 / 43 files) |
| `npm run build` | ✅ Build compiled successfully |
| `scan-secrets.mjs` | ✅ No secrets detected |
| `.env.local` not tracked | ✅ Confirmed |
| Secret values in logs/reports | ✅ None — only env var names appear |

---

## Files changed

### New files
- `scripts/make-clean-zip.mjs`
- `src/lib/counters/types.ts`
- `src/lib/counters/inMemoryStore.ts`
- `src/lib/counters/upstashStore.ts`
- `src/lib/counters/index.ts`
- `src/lib/security/visitorId.ts`
- `src/lib/__tests__/counters.test.ts`
- `src/lib/__tests__/visitorId.test.ts`
- `docs/upgrade-pack-reports/P01-REPORT.md` (this file)

### Modified files
- `package.json` — added `pack:clean` script
- `src/lib/env/server.ts` — added `VISITOR_COOKIE_SECRET` and `CSP_ENFORCE` to schema
- `src/middleware.ts` — CSP enforce/report-only flag logic
- `src/lib/__tests__/scoring.test.ts` — stale comment fix
- `src/lib/__tests__/ai.test.ts` — stale fixture string fix
- `src/content/landing.ts` — stale disclaimer text fix
- `.env.local.example` — added `VISITOR_COOKIE_SECRET` and `CSP_ENFORCE` entries
- `docs/DEPLOYMENT_CHECKLIST.md` — CSP enforcement switch procedure + updated env var table

### Unchanged (already done by Evolution Pack)
- `src/lib/quota/` — existing quota ledger preserved
- `src/lib/security/rateLimit.ts` — Upstash-backed rate limiter already existed
- `src/lib/scoring.ts` — +20 penalty already removed in phase 06
- `scripts/scan-secrets.mjs` — already existed

---

## Deferred to later prompts

| Item | Reason | Target |
|---|---|---|
| Wire `visitorId` as quota key in `/api/ai/analyze` | Needs trial engine from P06 to be useful; wiring now without trial logic is half-done | P06 |
| Migrate AI quota (`inMemoryLedger`) to `CounterStore` | P06 redesigns the whole quota flow; migrating now would cause a P06 rewrite | P06 |
| `VISITOR_COOKIE_SECRET` required in prod (hard failure) | Currently fail-closed (returns null → IP fallback); harder enforcement can be added in P06 | P06 |
