# PROMPT-01 T1+T2 — Plan

**Branch:** upgrade/pro-redesign  
**Target:** T1 (GH-S01) + T2 (GH-S02, S10)

## Files to change

1. `src/lib/__tests__/security.test.ts` — add `sub` arg to all `createEntitlementProof` calls (11 sites)
2. `src/lib/__tests__/mcp.test.ts` — add `sub` arg to `createEntitlementProof` calls (2 sites)
3. `src/app/api/mcp/auth/nonce/route.ts` — fix wrong `checkRateLimit` call (4-arg call, local fn only takes 1); add Deprecation headers
4. `docs/MCP_API.md`, `docs/MCP_SETUP.md`, `docs/API_REFERENCE.md` — update auth flow docs
5. `src/app/developer/page.tsx` — update CURL_EXAMPLE / FETCH_EXAMPLE to new flow
6. Install `bs58` and `@noble/curves` as explicit deps

## Already done (previous session)

- `.continue/` removed; `.gitignore` updated ✅
- `scripts/scan-secrets.mjs` created ✅
- `src/lib/__tests__/secrets.test.ts` created ✅
- `src/lib/security/rateLimit.ts` created ✅
- `src/lib/security/challenge.ts` created ✅
- `src/app/api/auth/challenge/route.ts` created ✅
- `src/app/api/auth/session/route.ts` created ✅
- `src/lib/subscription/verifier.ts` updated (sub+aud in proof) ✅
- `src/app/api/mcp/call/route.ts` updated (walletAddress from proof.sub) ✅
- `src/app/api/subscription/verify/route.ts` updated (no proof in response) ✅

## Remaining work

1. Fix `security.test.ts` and `mcp.test.ts` to pass `sub` to `createEntitlementProof`
2. Fix `nonce/route.ts` wrong checkRateLimit call + add Deprecation headers
3. Update docs + developer page
4. `npm install bs58 @noble/curves`
5. Quality gate: tsc 0 error, vitest all green, build PASS

---

## PROMPT-01 T3+T4+T5 — Plan (append)

**Branch:** upgrade/pro-redesign  
**Target:** T3 (GH-S04), T4 (GH-S05), T5 (GH-S11 partial)

### Files to change

1. `src/lib/log.ts` — new server-only log module (debug no-op in prod, info/error without user data)
2. `src/lib/ai/ollamaServer.ts` — new server-only Ollama HTTP module (prompt validation, maxTokens clamp, timeout)
3. `src/app/api/ai/inference/route.ts` — POST → 405, GET → `{available}` only + rate-limit
4. `src/app/api/ai/analyze/route.ts` — import `callOllama` from ollamaServer, quota from proof.sub or IP
5. `src/app/api/upload/route.ts` — magic-bytes, zod schema, auth via verifyProof, rate-limit per sub+IP, generic errors
6. `src/app/create-token/page.tsx` — add Authorization header to upload fetch (challenge→sign→session flow)
7. `src/hooks/useScanner.ts` — add try/catch + schema version guard on localStorage parse
8. `src/lib/__tests__/aiSecurity.test.ts` — new: T3+T4 acceptance criteria tests

### Risks

- `create-token/page.tsx` requires wallet-signing state; must not change UI/on-chain logic
- Magic-bytes check must handle both Buffer and ArrayBuffer (Node vs edge)
- zod already installed — no need to npm install

