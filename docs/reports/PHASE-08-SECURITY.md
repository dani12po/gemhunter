# PHASE 08 — Security Review / Red Team Report

**Scope:** local repo `d:\gemhunter` only. Mock environment (in-process Ed25519 keys, HMAC test secret, `vi.stubGlobal` fetch stubs, fake timers). No third-party network calls, no mainnet keys, no exploit publication.

## 1. Summary

|                       | Count                                                                         |
| --------------------- | ----------------------------------------------------------------------------- |
| Findings in registry  | 27                                                                            |
| Critical              | 3 (SEC-01, SEC-02 fixed earlier; SEC-23 open)                                 |
| High                  | 10 (8 fixed, 3 open: SEC-24, SEC-26, + Phase-06 mock-billing blocker)         |
| Medium                | 9 (SEC-21, SEC-22, SEC-10, SEC-15 fixed this phase)                           |
| Fixed in Phase 08     | SEC-05, SEC-06 (127→11 vulns), SEC-07, SEC-10, SEC-15, SEC-21, SEC-22, SEC-27 |
| Open release blockers | SEC-23 (next critical CVEs), SEC-24 (bigint-buffer), SEC-26 (raydium alpha)   |

## 2. Static analysis results

| Grep                                           | Matches                                                                                                 | Assessment                                                                               |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_.*(KEY\|SECRET\|TOKEN)` in `src/` | 0                                                                                                       | SEC-05 closed; Jupiter key is server-only `JUPITER_API_KEY`                              |
| `private.?key\|seed.?phrase\|mnemonic`         | 2 (comments in `mcp/auth.ts`, `handlers/swap.ts`)                                                       | no key material                                                                          |
| `eval(\|innerHTML =\|dangerouslySetInnerHTML`  | 0                                                                                                       | no XSS sinks                                                                             |
| `process.env` in non-API client files          | 3 files (`SolanaProvider`, `liquidity/page`, SwapUI prior to fix)                                       | only `NEXT_PUBLIC_` public values; SwapUI key usage removed                              |
| `fetch(…${…})` interpolated URLs               | 3 client sites (TokenSelectorModal jup.ag/dexscreener), 1 server (inference route, env-configured base) | client sites now base58-validated; server URL is operator-controlled env, not user input |
| `JSON.parse` without try/catch in API routes   | 0                                                                                                       | all wrapped                                                                              |
| Hardcoded secret literals                      | 1 (test fixture string in security.test.ts)                                                             | intentional test value                                                                   |

## 3. npm audit

Before: 127 vulnerabilities (2 critical, 38 high) — dominated by the `@solana/wallet-adapter-wallets` tree (Trezor/Reown/WalletConnect/Stellar).

Actions:

1. Removed `@solana/wallet-adapter-wallets` meta-package; added direct `@solana/wallet-adapter-phantom@0.9.29` + `@solana/wallet-adapter-solflare@0.6.33` (also resolves the Windows install blocker from Phase 01).
2. Removed unused, deprecated `@pinata/sdk` (upload route uses raw fetch).
3. Added npm overrides: `axios@^1.19.1`, `ws@^8.23.1`, `lodash@^4.18.1`, `form-data@^4.0.6`, `follow-redirects@^1.16.3`, `browserslist@^4.29.6`, `postcss@^8.5.34`.

After: **11 vulnerabilities (1 critical, 4 high, 6 moderate)** — full assessment in `docs/SECURITY_FINDINGS.md`. Remaining items all require SemVer-major upgrades (next@16, spl-token 0.1.x, web3.js 3.x) → tracked as release blockers / Phase 09.

## 4. Fixes applied in this phase

| Fix                                                      | File(s)                                                                                                                                                            |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 10 KB params size guard (SEC-21)                         | `src/app/api/mcp/call/route.ts`                                                                                                                                    |
| Restrictive CORS OPTIONS (no wildcard)                   | `src/app/api/mcp/call/route.ts`, `src/app/api/mcp/auth/nonce/route.ts`                                                                                             |
| walletAddress validation before quota keying (SEC-22)    | `src/app/api/ai/analyze/route.ts`                                                                                                                                  |
| Jupiter server-side proxy (SEC-05)                       | new `src/app/api/jupiter/quote/route.ts`, `src/app/api/jupiter/swap/route.ts`; `SwapUI.tsx` now calls the proxy; `.env.local.example` renamed to `JUPITER_API_KEY` |
| Devnet-default network (SEC-07)                          | `src/components/shared/SolanaProvider.tsx` → `src/lib/network/defaults.ts`                                                                                         |
| Real HTML escaping (SEC-10)                              | `src/lib/format.ts` `escHtml`                                                                                                                                      |
| Mint base58 validation before URL interpolation (SEC-27) | `src/components/swap/TokenSelectorModal.tsx`                                                                                                                       |
| CSP + HSTS + strict Permissions-Policy (SEC-15)          | `vercel.json`                                                                                                                                                      |
| Dependency prune + overrides (SEC-06)                    | `package.json`, lockfile                                                                                                                                           |

CSP note: `script-src 'unsafe-inline' 'unsafe-eval'` is required by Next.js 14 App Router hydration without a nonce setup; nonce-based tightening is a Phase 09/10 hardening item (non-blocker).

## 5. Security test suite

`src/lib/__tests__/security.test.ts` — 26 tests, mock-only:

```
 npx vitest run src/lib/__tests__/security.test.ts
 Test Files  1 passed (1)
      Tests  26 passed (26)
   Duration  ~2.6 s
```

Coverage: nonce replay (real in-process Ed25519 signature), expired challenge, proof tampering (1-char HMAC and plan-flip), expired/inactive proof, cross-plan escalation (403 PLAN_REQUIRED), X-Plan header ignored, wrong-secret proof rejected, oversized params (400), unknown tool (404), quota exhaustion (429), sanitizer `<script>` strip, prompt-injection strip, wallet address absent from prompt, free-plan AI 3/day limit, upload MIME/size rejection, upload happy path with stubbed fetch.

## 6. Verification evidence

```
node node_modules/typescript/bin/tsc --noEmit   → 0 errors
npx vitest run                                  → 7 files, 97 tests passed
npm run build                                   → PASS (all routes built)
```

## 7. Release stop conditions

Production release is blocked until:

1. **SEC-23** — `next` upgraded past 15.5.28 (Next 16 / React 19 migration), or a signed risk acceptance noting the unused vulnerable features (no next/image, middleware, Server Actions, rewrites; Vercel-hosted).
2. **SEC-24** — `bigint-buffer` chain resolved (spl-token upgrade) or risk-accepted with the untrusted-RPC mitigation documented.
3. **SEC-26** — raydium-sdk-v2 moved off alpha.
4. Phase 06 blocker: subscription program still MOCK ONLY — audited on-chain billing program required before mainnet billing.

No exposed secrets, no unsafe signing flow (all signing remains in the wallet), no entitlement bypass (HMAC + plan gate verified by tests), no MCP scope bypass (catalogue allowlist + quota + size guard verified).
