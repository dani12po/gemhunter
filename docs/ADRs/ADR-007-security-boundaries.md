# ADR-007: Security Boundaries

**Status:** Accepted  
**Date:** 2025-01-01  
**Deciders:** GEM HUNTER architecture team

---

## Context

Phase 01 audit identified 20 security findings (SEC-01 through SEC-20), including two fund-loss critical issues. This ADR documents the security boundary decisions that govern the platform and tracks which issues have been addressed.

---

## Core security invariants

These invariants must never be violated, regardless of feature requirements:

1. **No private key storage.** Private keys and seed phrases must never be stored anywhere — not in `localStorage`, cookies, server memory, logs, or databases. All transaction signing happens in the user's wallet (browser extension or mobile app).

2. **No server-side signing.** The server never holds a wallet that processes user funds. The only server-side wallet that may exist is the platform fee recipient (read-only address used only as a destination).

3. **On-chain verification for entitlements.** Any access control decision based on subscription status must call `SubscriptionVerifier.verify()`. Client-side state (localStorage, component state) is advisory only.

4. **Network default is devnet.** `NEXT_PUBLIC_NETWORK` defaults to `devnet` when unset or invalid. Mainnet requires explicit, validated opt-in. This prevents accidental mainnet transactions in development or misconfigured deployments.

---

## Findings and their status

### SEC-01 (CRITICAL) — Burn LP: isLPToken always returns true
**Risk:** Any token in a wallet could be "burned" as an LP token, causing irreversible fund loss.  
**Fix (Phase 02):** `isLPToken` now checks `mintInfo.mintAuthority` against the two known Raydium CPMM program IDs. Only tokens whose mint authority is a Raydium CPMM program address are treated as LP tokens.  
**Status:** Fixed in `src/app/burn-liquidity/page.tsx`.

### SEC-02 (CRITICAL) — lockLpTokens sends LP to unrecoverable PDA
**Risk:** `SystemProgram.programId` used as the lock program. No signer can recover the LP tokens — permanent fund loss.  
**Fix (Phase 02):** `lockLpTokens` replaced with a guard that throws an informative error. The method is callable but always fails with a clear message explaining the escrow program is not deployed.  
**Status:** Fixed in `src/lib/dex/raydium.ts`.

### SEC-03 (HIGH) — Hardcoded decimals 6 in SwapUI.tsx and TokenSelectorModal.tsx
**Risk:** Tokens with decimals != 6 (e.g. SOL at 9, BONK at 5) produce incorrect swap amounts.  
**Fix (Phase 02):**  
- `SwapUI.tsx`: added `useEffect` that calls `getMint` to resolve real decimals for `initialToToken`.  
- `TokenSelectorModal.tsx`: DexScreener and last-resort fallbacks now call Solana RPC `getAccountInfo (jsonParsed)` to get real decimals. Final default changed from 6 to 9.  
**Status:** Fixed.

### SEC-04 (HIGH) — /api/upload: no MIME validation, no rate limit, no timeout
**Risk:** Arbitrary files uploaded; DoS via large uploads; Pinata quota exhaustion via unlimited requests.  
**Fix (Phase 02):** Added in-memory rate limiter (10 req/60s per IP), MIME type allowlist (jpeg/png/gif/webp), 500KB size limit, and 10-second `AbortController` timeout on both Pinata fetch calls.  
**Status:** Fixed in `src/app/api/upload/route.ts`.

### SEC-05 (HIGH) — NEXT_PUBLIC_JUPITER_API_KEY exposed in client bundle
**Risk:** API key visible in browser DevTools. Any visitor can extract and use or exhaust the key.  
**Status:** Identified. Fix in Phase 03/04 — move Jupiter API calls to a server-side API route proxy. The key must be renamed to `JUPITER_API_KEY` (no NEXT_PUBLIC_ prefix) and all Jupiter fetch calls moved to `/api/jupiter/*` routes.

### SEC-06 (HIGH) — Default mainnet when NEXT_PUBLIC_NETWORK is empty
**Risk:** Developers on staging or missing env files transact on mainnet accidentally.  
**Fix (Phase 02):** `src/lib/network/defaults.ts` created. `resolveNetwork()` validates the env value against an allowlist; any invalid or missing value defaults to `devnet`.  
**Status:** Fixed (network/defaults.ts). Existing code that reads `NEXT_PUBLIC_NETWORK` directly must be migrated to use `DEFAULT_NETWORK` from this module in Phase 03/04.

### SEC-07 through SEC-20 — pending
These findings (npm vulnerabilities, missing CSP headers, missing test harness, etc.) are tracked in `docs/reports/PHASE-01-SECURITY-FINDINGS.md` and will be addressed in Phases 03 and 08.

---

## Open tasks (future phases)

| Task | Phase | Description |
|------|-------|-------------|
| Move Jupiter API key server-side | 03/04 | Rename to `JUPITER_API_KEY`, create `/api/jupiter/quote` and `/api/jupiter/swap` routes |
| Add CSP headers in next.config.js | 03 | Restrict script-src, connect-src to known hosts |
| npm vulnerability overrides | 03 | Override critical CVEs in package.json |
| Subscription verifier integration | 06 | Wire `SubscriptionVerifier` to on-chain program |
| Security red team | 08 | Full penetration test against Phase 07 build |

---

## Related ADRs
- ADR-001: no database (reduces attack surface)
- ADR-005: subscription contract (on-chain verification)
- ADR-006: MCP auth (JWT-based access control)
