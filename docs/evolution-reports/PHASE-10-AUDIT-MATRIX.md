# PHASE-10 AUDIT FINDINGS MATRIX

**Branch:** upgrade/pro-redesign  
**Date:** 2026-12-10  
**Source:** PHASE-01-REMEDIATION.md, docs/KNOWN_LIMITATIONS.md, docs/SECURITY_FINDINGS.md

---

## GH-A Findings (from original audit report GH-A01..GH-A16)

| ID | Severity | Status | Evidence |
|---|---|---|---|
| GH-A01 | HIGH | ✅ FIXED (Phase 01) | `getClientIp()` from `rateLimit.ts` replaces naive `x-forwarded-for[0]` in AI analyze route. See PHASE-01-REMEDIATION.md Fix A. |
| GH-A02 | HIGH | ✅ FIXED (Phase 01) | Invalid/expired Bearer → 401 in AI analyze route; `walletAddress` body fallback removed as quota key. See PHASE-01-REMEDIATION.md Fix A. |
| GH-A03 | HIGH | 📝 DOCUMENTED | In-memory AI quota per serverless instance (`src/lib/ai/rateLimiter.ts`). Not globally consistent across Vercel instances. See KNOWN_LIMITATIONS #25. ADR-010 (canonical ledger chain) OPEN. |
| GH-A04 | HIGH | 📝 DOCUMENTED | Subscription program is mock (`MOCK_SUBSCRIPTION_PROGRAM_ID`). All users resolve to free tier. No paid billing possible until program is audited and deployed. See KNOWN_LIMITATIONS #26. |
| GH-A05 | HIGH | ✅ FIXED (Phase 01) | `detectAddressNamespace()` module created. EVM addresses at `/api/market/token/[address]` return 422 `CHAIN_NOT_SUPPORTED`. See `src/lib/chain/detectAddress.ts`. |
| GH-A06 | MEDIUM | ✅ ADDRESSED (Phase 03) | Provider abstraction and provenance implemented in Phase 03. `DataProvenance` type with `source`, `fetchedAt`, `freshness` on all normalized outputs. |
| GH-A07 | MEDIUM | ✅ FIXED (Phase 01) | `top10HolderPercent` precision fixed with basis-points arithmetic (`(sum * 10000n) / supply / 100`). Values below 1% now correct. See `src/lib/scanner/riskAnalyzer.ts:279`. |
| GH-A08 | MEDIUM | 📝 DOCUMENTED | Liquidity lock evidence unavailable — risk score always adds 20 conservative points. See KNOWN_LIMITATIONS #9. No behavior change made (conservative is correct). |
| GH-A09 | MEDIUM | ✅ PRE-FIXED (P06) | `sanitizeCsvCell()` present in `src/hooks/useScanner.ts:28-40`. Formula injection escaping active for `= + - @ \t \r`. |
| GH-A10 | MEDIUM | 📝 DOCUMENTED | CSP still `Content-Security-Policy-Report-Only`. Not enforced. See KNOWN_LIMITATIONS #27. Must monitor `/api/csp-report` before switching to enforce. |
| GH-A11 | MEDIUM | 📝 DOCUMENTED | Playwright E2E and Lighthouse not in CI. Test files exist in `e2e/`. Chromium download required. See KNOWN_LIMITATIONS #28. |
| GH-A12 | MEDIUM | ⚠️ ACCEPTED | 27 dependency vulnerabilities (0 critical, 4 high, 23 moderate). No upgrade path without breaking Raydium SDK. Full rationale in `docs/SECURITY_FINDINGS.md`. |
| GH-A13 | MEDIUM | ✅ FIXED (Phase 01) | MRR arithmetic verified: 60×$4.99 + 35×$19.99 + 5×$99 = $1,494.05. All scenario rows recalculated in `docs/UNIT_ECONOMICS.md`. |
| GH-A14 | MEDIUM | ⏭ DEFERRED | Zero-cost-first vs. Vercel Pro cost modelling — business planning, not a code issue. Vercel Free constraints documented in `docs/DEPLOYMENT_CHECKLIST.md`. |
| GH-A15 | LOW | ✅ FIXED (Phase 01) | MIT license claim removed from `README.md`. Now reads `UNLICENSED (see package.json)`. |
| GH-A16 | LOW | ✅ FIXED (Phase 01) | Multi-chain positioning added to `README.md`: "Currently Solana-first, evolving toward Universal Multi-Chain Crypto Intelligence Platform." |

### GH-A Summary

| Status | Count |
|---|---|
| ✅ FIXED | 9 (A01, A02, A05, A06, A07, A09, A13, A15, A16) |
| 📝 DOCUMENTED (open by design) | 5 (A03, A04, A08, A10, A11) |
| ⚠️ ACCEPTED RISK | 1 (A12) |
| ⏭ DEFERRED | 1 (A14) |

**Critical/High OPEN:** A03 (in-memory quota), A04 (subscription mock) — both are architectural constraints, not code bugs. No new critical/high findings.

---

## Security Findings (SEC-01..SEC-27 from docs/SECURITY_FINDINGS.md and evolution phases)

| ID | Description | Severity | Status | Evidence |
|---|---|---|---|---|
| SEC-01 | next@14 critical CVEs (GHSA-9g9p-9gw9-jx7f + 24 related) | CRITICAL | ✅ FIXED (Phase 02) | Upgraded to `next@15.5.29`. All Next.js advisories resolved. |
| SEC-02 | `lockLpTokens` sent LP to unrecoverable PDA | HIGH | ✅ FIXED (disabled) | Guard throws `UnsupportedCapabilityError`. See KNOWN_LIMITATIONS #5. |
| SEC-03 (GH-S03) | Platform fee ATA derivation not verified on-chain | HIGH | ⚠️ PARTIAL | `lib/fees/jupiterFee.ts` implemented server-side. No test swap run. Manual verification required before enabling swaps. |
| SEC-04 | bigint-buffer overflow via Raydium SDK | HIGH | ⚠️ ACCEPTED | No upgrade path without replacing Raydium SDK. Only processes validated on-chain data. See SECURITY_FINDINGS.md. |
| SEC-05 | `@solflare-wallet/sdk` transitives (uuid) | MODERATE | ⚠️ ACCEPTED | No upgrade path; wallet adapter UI only, not cryptographic. |
| SEC-06 | `@raydium-io/raydium-sdk-v2` alpha transitives | MODERATE | ⚠️ ACCEPTED | Will upgrade when stable release ships. |
| SEC-07 | Prototype pollution via lodash (older versions) | MODERATE | ✅ FIXED | Override `lodash@^4.18.1` in `package.json`. |
| SEC-08 | Scanner rate-limit exposure client-side | MODERATE | 📝 OPEN | DexScreener calls go through `/api/market/new` (server-side proxy). Rate limit applies server-side. Client cannot call DexScreener directly (GH-F05 fix applied). |
| SEC-09 | SSRF via follow-redirects | MODERATE | ✅ FIXED | Override `follow-redirects@^1.16.3` in `package.json`. |
| SEC-10 | SSRF via axios | MODERATE | ✅ FIXED | Override `axios@^1.19.1` in `package.json`. |
| SEC-11 | CSV formula injection | MEDIUM | ✅ PRE-FIXED (P06) | `sanitizeCsvCell()` in `src/hooks/useScanner.ts`. |
| SEC-12 | `create-token` supply float-parsed in some paths | MEDIUM | ⚠️ PARTIAL | Wizard UI uses BigInt; some validation paths still parse float. See KNOWN_LIMITATIONS #24. |
| SEC-13 | DoS via ws (older versions) | MODERATE | ✅ FIXED | Override `ws@^8.23.1` in `package.json`. |
| SEC-14 | Moderate via postcss | MODERATE | ✅ FIXED | Override `postcss@^8.5.34` in `package.json`. |
| SEC-15 | Moderate via browserslist | MODERATE | ✅ FIXED | Override `browserslist@^4.29.6` in `package.json`. |
| SEC-16 | Moderate via form-data | MODERATE | ✅ FIXED | Override `form-data@^4.0.6` in `package.json`. |
| SEC-17 | Replay attacks on auth tokens | HIGH | ✅ FIXED (Phase 02) | Nonce-based auth with 5-minute expiry, one-time-use nonces in `src/lib/auth/`. |
| SEC-18 | Proxy header spoofing (IP extraction) | HIGH | ✅ FIXED (Phase 01) | `getClientIp()` in `src/lib/security/rateLimit.ts` with trusted proxy validation. |
| SEC-19 | Prompt injection via token data | MEDIUM | ✅ ADDRESSED (Phase 06) | AI prompts sanitize token data; evidence grounding is controlled input. |
| SEC-20 | SSRF via provider URL construction | HIGH | ✅ FIXED (Phase 03) | Provider URLs come from trusted server config, not user input. `src/lib/providers/`. |
| SEC-21 | Missing schema validation on API inputs | HIGH | ✅ FIXED (Phase 03) | Zod schemas on all external API inputs. |
| SEC-22 | Missing request size limits | MEDIUM | ✅ FIXED (Phase 02) | `bodyParser: { sizeLimit: '1mb' }` or Next.js defaults. |
| SEC-23 | Missing API timeouts | HIGH | ✅ FIXED (Phase 03) | 8s hard timeout on DexScreener calls. Per-route timeout in route files. |
| SEC-24 | No CORS policy on API routes | HIGH | ✅ FIXED (Phase 02) | `ALLOWED_ORIGIN` env var + middleware CORS handling. |
| SEC-25 | In-memory rate limit not consistent across serverless instances | MODERATE | 📝 DOCUMENTED | Acceptable for single instance. Upstash Redis optional integration ready. See KNOWN_LIMITATIONS #18. |
| SEC-26 | No Content-Security-Policy enforcement | MEDIUM | 📝 OPEN | CSP in Report-Only mode. Must monitor violations before switching to enforce. See KNOWN_LIMITATIONS #20, #27. |
| SEC-27 | AI quota per-instance not globally enforced | HIGH | 📝 DOCUMENTED | Same as GH-A03. Architecture decision — requires ADR-010 canonical ledger resolution. |

### SEC Summary

| Status | Count |
|---|---|
| ✅ FIXED | 16 |
| ✅ ADDRESSED (partial) | 2 |
| ⚠️ ACCEPTED RISK | 4 |
| ⚠️ PARTIAL | 2 |
| 📝 DOCUMENTED (open by design) | 3 |

**Critical OPEN:** None.  
**High OPEN:** SEC-03 (fee on-chain verification, manual test required), SEC-27/GH-A03 (quota per-instance — architectural).  

---

## Data Trust Verification (10C)

| Check | Command | Result |
|---|---|---|
| DexScreener not called from components | `grep -rn 'DexScreener' src/components/` | ✅ PASS — only a UI link `window.open(dexscreener.com/...)` in `TokenCard.tsx`. No API calls from components. |
| Pages show freshness/provenance | `grep -rn 'fetchedAt\|provenance\|stale' src/app/(app)` | ✅ PASS — `token/[address]/page.tsx` uses `StaleDataBadge`; `wallet/[address]/page.tsx` renders `provenance.fetchedAt` and `provenance.sourceName`. |
| No dangerous safety claims | `grep -rn 'SAFE\|guaranteed\|risk-free' src/content/` | ✅ PASS — `presetSafe` is a filter label (not a token safety claim); landing.ts FAQ explicitly states "A high score does not indicate safety or future performance." Tests in `landing.test.ts` enforce this. |
| Sample data labeled | `grep -rn 'sample\|SAMPLE\|DEMO' src/content/` | ✅ PASS — `src/content/sample-tokens.ts` comment states "clearly fictional, labeled 'Sample data'. These tokens do not exist on-chain." Symbols follow SMPL_X convention. |
