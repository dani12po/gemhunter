# PROMPT-09 PLAN — BACKEND HARDENING

## Files to change (in order)

1. **Install** `@upstash/ratelimit @upstash/redis`
2. **`src/lib/security/rateLimit.ts`** — unified RateLimiter with Upstash backend + in-memory fallback; `getClientIp`; pruning/LRU
3. **`src/lib/security/rateLimits.ts`** (new) — RATE_LIMITS table (single source of truth)
4. **`src/lib/api/respond.ts`** (new) — `ok()` / `fail()` helpers, requestId
5. **`src/lib/log.ts`** — upgrade to JSON structured logger with redaction
6. **`src/middleware.ts`** (new) — per-request nonce, CSP (Report-Only), CORS
7. **`src/app/api/csp-report/route.ts`** (new) — POST endpoint, rate-limited, no PII
8. **`src/app/api/health/route.ts`** (new) — GET health check
9. **`src/app/api/jupiter/quote/route.ts`** — replace inline limiter with shared module + fail() shape
10. **`src/app/api/jupiter/swap/route.ts`** — same
11. **`src/app/api/market/new/route.ts`** — replace inline rateLimitMap + console.error
12. **`src/app/api/market/summary/route.ts`** — replace console.error
13. **`src/app/api/market/token/[address]/route.ts`** — replace console.error
14. **`src/app/api/ai/analyze/route.ts`** — add requestId, fail() for errors
15. **`src/app/api/ai/inference/route.ts`** — use shared rateLimit
16. **`src/app/api/auth/challenge/route.ts`** — use RATE_LIMITS table
17. **`src/app/api/auth/session/route.ts`** — use RATE_LIMITS table
18. **`src/app/api/subscription/verify/route.ts`** — use RATE_LIMITS
19. **`src/app/api/mcp/auth/nonce/route.ts`** — use RATE_LIMITS
20. **`src/app/api/mcp/call/route.ts`** — use RATE_LIMITS
21. **`src/app/api/upload/route.ts`** — use RATE_LIMITS
22. **`next.config.js`** — remove old CSP header (middleware handles it now), keep others
23. **`src/lib/__tests__/security.test.ts`** — extend with T5 test cases
24. **`scripts/smoke-api.mjs`** (new) — smoke test all endpoints
25. **docs/DEPLOYMENT.md**, **docs/INCIDENT_RESPONSE.md**, **docs/THREAT_MODEL.md** — update
26. **docs/prompt-pack/STATUS.md** — mark fase 09 DONE

## Risks

- MCP route shape must NOT change (R6) — only non-MCP routes get `fail()` shape
- CSP Report-Only initially — do not enforce
- Redis is optional — in-memory fallback always works
- Remove all `console.log`/`console.error` in src/ and replace with `log.*`
