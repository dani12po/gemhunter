# GEM HUNTER — Security Test Plan (Phase 08)

Mock-only plan: every test runs against the local repo with stubbed or pure code paths. No third-party network calls, no mainnet keys. Executable cases live in `src/lib/__tests__/security.test.ts` (vitest, node environment); static-audit cases are grep scripts run during review.

## 1. Authentication / Session

| TC      | Test case                                            | Function under test             | Expected result                        | Test    |
| ------- | ---------------------------------------------------- | ------------------------------- | -------------------------------------- | ------- |
| AUTH-01 | Nonce replay: same nonce+signature twice             | `verifyNonceSignature`          | 1st `true`, 2nd `false`                | AUTH-01 |
| AUTH-02 | Signature by wrong wallet                            | `verifyNonceSignature`          | `false`; nonce not consumed by failure | AUTH-02 |
| AUTH-03 | Expired challenge (6 min, fake timers)               | `verifyNonceSignature`          | `false`                                | AUTH-03 |
| AUTH-04 | Fresh nonce replaces old one                         | `generateNonce`                 | old nonce unverifiable                 | AUTH-04 |
| AUTH-05 | Tampered proof (1 char of HMAC)                      | `verifyProof`                   | `null`                                 | AUTH-05 |
| AUTH-06 | Payload plan flip free→elite                         | `verifyProof`                   | `null` (HMAC mismatch)                 | AUTH-06 |
| AUTH-07 | Expired proof (issuedAt 700 s ago)                   | `verifyProof` / `verifyMcpAuth` | `null`                                 | AUTH-07 |
| AUTH-08 | `isActive:false` proof                               | `verifyMcpAuth`                 | `null`                                 | AUTH-08 |
| AUTH-09 | Cross-plan escalation: free proof → `swap.get_quote` | route + `isPlanSufficient`      | 403 PLAN_REQUIRED                      | AUTH-09 |

## 2. Subscription / Entitlement

| TC     | Test case                                          | Function            | Expected                   | Test                      |
| ------ | -------------------------------------------------- | ------------------- | -------------------------- | ------------------------- |
| SUB-01 | `X-Plan: elite` header ignored; free proof governs | route               | 403 PLAN_REQUIRED          | SUB-01                    |
| SUB-02 | `fallback_free` proof decodes as free              | `verifyProof`       | `plan:'free'`, not premium | SUB-02                    |
| SUB-03 | Proof signed with wrong secret                     | `verifyProof`       | `null`                     | SUB-03                    |
| SUB-04 | Mock plan map invalid JSON                         | `_verifyMock`       | fallback free              | covered in Phase 06 suite |
| SUB-05 | PDA data < 91 bytes                                | `_parseAccountData` | throws                     | SC-01 below               |

## 3. Smart Contract / On-Chain Logic (mock only)

| TC    | Test case                            | Expected                                               |
| ----- | ------------------------------------ | ------------------------------------------------------ |
| SC-01 | Account data too short               | `SubscriptionVerifierError('Account data too short')`  |
| SC-02 | Version != 1                         | `SubscriptionVerifierError('Unknown account version')` |
| SC-03 | Paid plan with non-USDC payment mint | `SubscriptionVerifierError('Unexpected payment mint')` |
| SC-04 | Expired expiryTime                   | plan degrades to `free`                                |

(These are exercised by unit calls with synthetic 91-byte buffers — same pattern as `src/lib/__tests__/subscription.test.ts`.)

## 4. Transactions

| TC    | Test case                                                    | Expected                                                           |
| ----- | ------------------------------------------------------------ | ------------------------------------------------------------------ |
| TX-01 | `swap.prepare_transaction` output `txBase64` is always `''`  | No server-built transaction ever returned unsigned-but-forwardable |
| TX-02 | Swap tools `sideEffects:false` and sign/broadcast impossible | catalogue invariant (already in `mcp.test.ts`)                     |

## 5. Web App / API

| TC     | Test case                                                                | Expected                                                                                      | Test                             |
| ------ | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | -------------------------------- |
| WEB-01 | No wildcard CORS on `/api/mcp/call`                                      | `Access-Control-Allow-Origin` = `ALLOWED_ORIGIN` (default `https://gemhunter.app`), never `*` | code review + OPTIONS handler    |
| WEB-02 | API responses carry `CSP: default-src 'none'`, `Cache-Control: no-store` | `BASE_HEADERS`                                                                                | code review                      |
| WEB-03 | No user-controlled interpolated fetch URL server-side                    | grep                                                                                          | zero matches in `src/app/api/**` |
| WEB-04 | `/api/ai/analyze` rejects invalid walletAddress                          | 400                                                                                           | T-21 regression (route guard)    |

## 6. MCP / Agent

| TC      | Test case                            | Expected                                    | Test    |
| ------- | ------------------------------------ | ------------------------------------------- | ------- |
| MCP-01  | 100 KB `params.query`                | 400 INVALID_PARAMS (size guard)             | MCP-01  |
| MCP-01b | Small params pass guard              | 200 (no false positive)                     | MCP-01b |
| MCP-02  | Unknown tool `admin.grant_elite`     | 404 TOOL_NOT_FOUND                          | MCP-02  |
| MCP-03  | Free quota (10) exhausted, 11th call | 429 QUOTA_EXCEEDED                          | MCP-03  |
| MCP-04  | Token name `<script>` sanitized      | no `<script` in output                      | MCP-04  |
| MCP-05  | Injection phrases stripped           | no `ignore previous` / `system:` / `[INST]` | MCP-05  |
| MCP-06  | Missing token                        | 401 AUTH_REQUIRED before dispatch           | MCP-06  |

## 7. AI

| TC    | Test case                                   | Expected                                  | Test  |
| ----- | ------------------------------------------- | ----------------------------------------- | ----- |
| AI-01 | Injected token name in prompt               | sanitized; system instruction stays first | AI-01 |
| AI-02 | Wallet address not in wallet-summary prompt | address absent                            | AI-02 |
| AI-03 | Free plan 3/day; 4th rejected               | `allowed:false`, remaining 0              | AI-03 |
| AI-04 | Long input truncated (context exhaustion)   | ≤ 2000 chars                              | AI-04 |

## 8. Secrets / Dependencies

| TC     | Method                                             | Expected                                        | Result                           |
| ------ | -------------------------------------------------- | ----------------------------------------------- | -------------------------------- |
| SEC-t1 | grep `NEXT_PUBLIC_.*KEY\|SECRET\|TOKEN` in `src/`  | 0 matches                                       | PASS (post SEC-05 fix)           |
| SEC-t2 | grep `private.?key\|seed.?phrase\|mnemonic`        | comments only, no material                      | PASS                             |
| SEC-t3 | grep hardcoded secret literal                      | test fixture string only                        | PASS                             |
| SEC-t4 | grep `eval(\|innerHTML =\|dangerouslySetInnerHTML` | 0 in `src/`                                     | PASS                             |
| SEC-t5 | `npm audit --json`                                 | criticals documented & mitigated (see findings) | 2 critical → blockers documented |

## 9. No-DB Architecture

| TC     | Test case                                        | Expected                                                   |
| ------ | ------------------------------------------------ | ---------------------------------------------------------- |
| NDB-01 | Expired proof across instances (no server state) | HMAC + issuedAt TTL only — stateless, no replay window     |
| NDB-02 | Nonce/quota stores in-memory only                | documented single-process limitation (see findings SEC-23) |
| NDB-03 | Entitlement cache 60 s TTL                       | stale entitlement bounded to 60 s (verify route)           |

## 10. UI / Presentation (static audit)

| TC    | Test case                                   | Expected                             | Result |
| ----- | ------------------------------------------- | ------------------------------------ | ------ |
| UI-01 | No `dangerouslySetInnerHTML` anywhere       | grep 0                               | PASS   |
| UI-02 | No `eval(` in `.tsx`                        | grep 0                               | PASS   |
| UI-03 | Token metadata rendered as React text nodes | yes                                  | PASS   |
| UI-04 | Solscan links use cluster param             | pending (SEC-14, mainnet-only links) | OPEN   |

## Execution

```powershell
npx vitest run src/lib/__tests__/security.test.ts   # 26 tests
node node_modules/typescript/bin/tsc --noEmit        # 0 errors
npm run build                                        # PASS
```

Test doubles used: in-process Ed25519 keypair (`@noble/curves`), HMAC test secret, `vi.stubGlobal('fetch')` for the Pinata happy path, `vi.useFakeTimers` for TTL expiry, pure `chains.list_supported` handler for dispatch-path tests.
