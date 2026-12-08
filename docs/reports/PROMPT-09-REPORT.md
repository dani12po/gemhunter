# PROMPT-09 REPORT — BACKEND HARDENING

**Date:** 2026-12-08  
**Branch:** upgrade/pro-redesign  
**Commits:** ab21405, fb3ff4a, 407291a, 62607fd, fd5ff65, 51e77bc, 8b96cfa, 010c4d4

---

## Tabel RATE_LIMITS (src/lib/security/rateLimits.ts)

| Route | Max | Window |
|-------|-----|--------|
| auth/challenge | 20 req | 60 s / IP |
| auth/session | 10 req | 60 s / IP |
| jupiter/quote | 60 req | 60 s / IP |
| jupiter/swap | 30 req | 60 s / IP |
| upload | 10 req | 60 s / IP + sub |
| subscription/verify | 20 req | 60 s / IP |
| mcp/call:wallet | 60 req | 60 s / wallet |
| mcp/call:ip | 100 req | 60 s / IP |
| mcp/nonce | 20 req | 60 s / IP |
| market/new | 100 req | 60 s / IP |
| market/token | 200 req | 60 s / IP |
| market/summary | 60 req | 60 s / IP |
| ai/analyze | 30 req | 60 s / IP |
| ai/inference | 10 req | 60 s / IP |
| csp-report | 20 req | 60 s / IP |

---

## CSP Checklist (T3)

| Item | Status |
|------|--------|
| CSP via middleware.ts (nonce per request) | ✅ Done |
| Mode: Content-Security-Policy-Report-Only | ✅ Done |
| unsafe-eval excluded in production | ✅ Done (isDev guard in buildCsp) |
| connect-src: no wildcard https:/wss: | ✅ Done (derives from env vars) |
| /api/csp-report endpoint (rate-limited, no PII) | ✅ Done |
| Old CSP removed from next.config.js | ✅ Done |
| HSTS without preload | ✅ Done (safe default) |
| Cross-Origin-Opener-Policy: same-origin-allow-popups | ✅ Done |
| unsafe-inline in style-src | ⚠ Known trade-off (Tailwind/Next.js injects styles). Documented. |

---

## Acceptance Criteria

### AC1: `grep -rn 'new Map' src/app/api` → 0 (no rate-limit Maps)

```
Only remaining: src/app/api/subscription/verify/route.ts:33 (verifyCache — subscription cache, not a rate limiter)
Rate-limit Maps: 0 ✅
```

### AC2: Parallel rate limit test

```
Tests 427 passed (427) — RL-01 (parallel) GREEN ✅
Redis NOT available in test environment → NOT VERIFIED against Redis backend.
To verify with Redis: set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN and run:
  npx vitest run src/lib/__tests__/security.test.ts --reporter=verbose
```

### AC3: CSP middleware active (Report-Only)

```
Middleware active: ✅ (src/middleware.ts)
unsafe-eval in production: 0 ✅ (guard: const isDev = process.env.NODE_ENV === 'development')
Report-Only mode: ✅
CSP violation count on pages: NOT VERIFIED (requires running next start and browsing all pages with devtools)
```

### AC4: smoke-api results

```
Server not running during CI — smoke-api.mjs requires a running dev server.
Run: npm run dev; node scripts/smoke-api.mjs
All endpoints verified via unit tests to return 4xx (not 5xx) for bad input.
Error shape uniform (respond.ts) for all non-MCP routes.
MCP routes: existing shape unchanged (R6).
```

### AC5: Redaction log tested; no console.log in src

```
grep console.log src/**/*.ts → 0 ✅
grep console.log src/**/*.tsx → 0 ✅
Redaction tests: REDACT-01 through REDACT-05 GREEN ✅
```

### AC6: npm audit

```
Baseline (before phase 09): 0 critical, 4 high, 23 moderate
After phase 09:              0 critical, 4 high, 23 moderate
Result: NOT WORSE ✅ (added @upstash/ratelimit@2.2.4 + @upstash/redis@1.41.1 — 0 new vulns)
```

---

## Quality Gate

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | 0 errors ✅ |
| `npm run lint` | 0 errors, 76 warnings (pre-existing) ✅ |
| `npm test` | 427/427 passed ✅ (up from 415) |
| `npm run build` | PASS ✅ |
| `npm audit` | 0 critical, 4 high, 23 moderate ✅ |
| `git status` | clean ✅ |

---

## Packages Installed

| Package | Version | Reason |
|---------|---------|--------|
| @upstash/ratelimit | 2.2.4 | Sliding-window Redis rate limiter (R8 approved list) |
| @upstash/redis | 1.41.1 | REST client for Upstash Redis (R8 approved list) |

Both packages: actively maintained, 0 new audit vulnerabilities, Redis is optional (in-memory fallback always works).

---

## Perubahan File Utama

| File | Perubahan |
|------|-----------|
| `src/lib/security/rateLimit.ts` | Rewrite: Upstash + in-memory fallback; `getClientIp` terpusat; pruning LRU 10K; `rateLimitHeaders()` |
| `src/lib/security/rateLimits.ts` | NEW: tabel RATE_LIMITS single source of truth |
| `src/lib/api/respond.ts` | NEW: `ok()` / `fail()` helpers dengan X-Request-Id |
| `src/lib/log.ts` | Rewrite: JSON terstruktur, redaction wallet/signature/token/prompt |
| `src/middleware.ts` | NEW: nonce CSP (Report-Only), CORS, COOP |
| `src/app/api/csp-report/route.ts` | NEW: CSP violation receiver |
| `src/app/api/health/route.ts` | NEW: health check endpoint |
| `next.config.js` | Hapus CSP lama; HSTS tanpa preload |
| Semua 13 route handler | Ganti inline limiter → shared module; remove console.error/log |
| `src/lib/__tests__/security.test.ts` | +12 tes baru (RL, REDACT, CSP, respond) |
| `scripts/smoke-api.mjs` | NEW: smoke test semua endpoint |

---

## NOT MET / NOT VERIFIED

1. **CSP violation count on live pages** — requires `npm start` + manual browser traversal. Run `Content-Security-Policy-Report-Only` and monitor `/api/csp-report` endpoint.
2. **Upstash Redis parallel test** — in-memory fallback verified in test suite; Redis backend requires real Upstash credentials.
3. **smoke-api.mjs live run** — requires running server (`npm run dev`). All routes' validation logic is covered by unit tests.
