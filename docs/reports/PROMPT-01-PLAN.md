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
