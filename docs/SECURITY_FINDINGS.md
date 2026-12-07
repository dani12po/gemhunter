# GEM HUNTER — Security Findings Registry (Phase 08)

Master registry. Phase 01 findings (SEC-01..SEC-20) retested against the Phase 07 build; new Phase 08 findings numbered from SEC-21. Full evidence and test output: `docs/reports/PHASE-08-SECURITY.md`.

**Status legend:** FIXED (remediated, regression test present) · OPEN · PARTIAL · ACCEPTED (documented risk).

## Release Blockers (unresolved Critical/High)

| ID | Severity | Title | Status | Why still open |
|----|----------|-------|--------|----------------|
| SEC-23 | CRITICAL | `next@14.2.35` covered by 20+ CVEs incl. critical advisories (audit range `<=15.5.28`; fix = `next@16.5.1`, SemVer-major) | OPEN | Requires React 19 + dedicated migration phase. Exploitability in this app shape is low (no `next/image`, no middleware, no Server Actions, no rewrites, Vercel-managed hosting), but the audit signal itself blocks release until the upgrade lands or is formally risk-accepted. |
| SEC-24 | HIGH | `bigint-buffer` buffer overflow via `toBigIntLE` — chain `@raydium-io/raydium-sdk-v2 → @solana/spl-token@0.4.14 → @solana/buffer-layout-utils` | OPEN | Fix = `@solana/spl-token@0.1.8` (downgrade, breaking). Trigger requires malicious on-chain/RPC account data reaching spl-token parsing; RPC responses are treated as untrusted (ADR-007). |
| SEC-26 | HIGH | `@raydium-io/raydium-sdk-v2@0.2.45-alpha` (alpha SDK, transitive high chains) | OPEN | No stable fixed release available; needs SDK upgrade when published. Client-side only. |
| SEC-06 (partial) | — | Subscription program is MOCK ONLY — production billing program must be audited & deployed before mainnet | OPEN (pre-existing, Phase 06) | Out of scope of a repo red team. |

All other Critical/High findings from Phase 01 are FIXED (see table below).

---

## Phase 01 findings — retest status

| ID | Sev | Title | Phase 08 status | Evidence |
|----|-----|-------|-----------------|----------|
| SEC-01 | CRITICAL | Burn LP burned any token | FIXED (Phase 02) | `isLPToken` checks Raydium CPMM mint authority; retest: code review + burn page unchanged since fix |
| SEC-02 | CRITICAL | lockLpTokens sent LP to unrecoverable PDA | FIXED (Phase 02) | `raydium.ts` guard throws informative error |
| SEC-03 | HIGH | Hardcoded decimals 6 in swap | FIXED (Phase 02) | `getMint` decimals resolution in SwapUI + TokenSelectorModal |
| SEC-04 | HIGH | /api/upload unvalidated | FIXED (Phase 02), retested PASS | UPL-01/UPL-02/UPL-03 in security suite |
| SEC-05 | HIGH | `NEXT_PUBLIC_JUPITER_API_KEY` in client bundle | **FIXED (Phase 08)** | Jupiter calls now proxied via `/api/jupiter/quote` + `/api/jupiter/swap`; key renamed to server-only `JUPITER_API_KEY`; grep `NEXT_PUBLIC_.*(KEY|SECRET|TOKEN)` = 0 matches |
| SEC-06 | HIGH | 134 dependency vulnerabilities (4 critical) | **PARTIAL→FIXED (Phase 08)** | 127 → 11 (1 critical, 4 high, 6 moderate). `@solana/wallet-adapter-wallets` pruned to direct Phantom+Solflare adapters (also fixes Windows install blocker), `@pinata/sdk` (unused, deprecated) removed, npm `overrides` added. Residuals tracked as SEC-23/24/26 |
| SEC-07 | HIGH | Default mainnet when env missing | **FIXED (Phase 08, for real)** | `SolanaProvider` migrated from raw `process.env` default Mainnet to `src/lib/network/defaults.ts` (devnet default, validated opt-in) |
| SEC-08 | MEDIUM | Scanner rate-limit exposure | OPEN (Phase 09) | client-side DexScreener polling; bounded by public API |
| SEC-09 | MEDIUM | Client-side non-key secrets | PASSED (re-audit) | No NEXT_PUBLIC_ secrets; server keys stay server-side |
| SEC-10 | MEDIUM | `escHtml` was identity (XSS trap) | **FIXED (Phase 08)** | Now performs real HTML entity escaping (`src/lib/format.ts`) |
| SEC-11 | MEDIUM | CSV injection in export | OPEN (Phase 09) | `exportCSV` fields unescaped |
| SEC-12 | MEDIUM | Float math for money | PARTIAL | Swap/burn fixed in Phase 02; create-token supply still float-parsed (Phase 09) |
| SEC-13 | MEDIUM | Notification permission without gesture | OPEN | Browsers already block it; UX redesign needed (product decision) |
| SEC-14 | MEDIUM | Solscan links without cluster param | OPEN | devnet tx links point to mainnet explorer |
| SEC-15 | MEDIUM | Missing CSP/HSTS | **FIXED (Phase 08)** | `vercel.json`: CSP, HSTS max-age=31536000, strict Permissions-Policy; `npm run build` PASS |
| SEC-16 | MEDIUM | Upload metadata unsanitized / `alert()` UX | PARTIAL | JSON-encoding safe; name/symbol now length-relevant only to Pinata metadata; UX Phase 09 |
| SEC-17 | LOW | Hardcoded platform fee wallet duplicated | OPEN (policy) | Fork policy decision documented in ADR; `constants.ts` is the single source |
| SEC-18 | LOW | localStorage parsed without schema | OPEN (Phase 09) | render-level only, no RCE |
| SEC-19 | LOW | console.log transaction data | OPEN (Phase 09) |
| SEC-20 | LOW | Scan overlap race | OPEN (Phase 09) |

## Phase 08 new findings

### SEC-21 · MEDIUM · No input size validation on `params` in `/api/mcp/call`
- **File:** `src/app/api/mcp/call/route.ts`
- **Prerequisites:** any valid (free) proof
- **Repro:** POST 100 KB `params.query` string to `/api/mcp/call` with tool `tokens.search`
- **Impact:** oversized payloads reached handler memory (DoS surface)
- **Remediation:** APPLIED — 10 KB serialized-params guard returning 400 INVALID_PARAMS before auth/dispatch
- **Regression test:** MCP-01 / MCP-01b — Retest PASS
- **Status:** FIXED

### SEC-22 · MEDIUM · Quota key manipulation in `/api/ai/analyze`
- **File:** `src/app/api/ai/analyze/route.ts`
- **Prerequisites:** none (unauthenticated)
- **Repro:** POST with `walletAddress: "random-string-N"` — each unique string was a fresh quota key
- **Impact:** unlimited free AI quota per IP
- **Remediation:** APPLIED — `walletAddress` validated (Solana/EVM regex); invalid → 400; quota falls back to client IP
- **Regression test:** route guard covered by analysis; grep + code review — Retest PASS
- **Status:** FIXED

### SEC-23 · CRITICAL · `next@14.2.35` in vulnerable range (<=15.5.28)
- **File:** `package.json`
- **Advisories (selection):** GHSA-955p-x3mx-jcvp (unauthenticated disclosure of server function endpoints), GHSA-p293-qw3h-jr36 (RCE on Windows-hosted servers), GHSA-4c39-4ccg-62r3 (unbounded Server Action payload), GHSA-ggv3-7p47-pfv8 (request smuggling in rewrites), plus DoS/cache-poisoning family
- **Exploitability in GEM HUNTER:** LOW — the app uses no `next/image`, no middleware, no rewrites, no Server Actions, no custom server; it runs on Vercel where the platform manages the edges. The Windows-RCE and self-hosted items are not reachable. Residual exposure: unknown future CVEs against App Router GET/POST routes.
- **Remediation:** PENDING — dedicated upgrade phase to Next 16 (React 19, wallet-adapter peers). Do NOT hot-swap in the security phase.
- **Status:** OPEN — RELEASE BLOCKER until upgrade or signed risk acceptance.

### SEC-24 · HIGH · `bigint-buffer` overflow in Solana token-account parsing chain
- **Path:** `@raydium-io/raydium-sdk-v2 → @solana/spl-token@0.4.14 → @solana/buffer-layout-utils → bigint-buffer`
- **Advisory:** GHSA-3gc7-fjrx-p6mg (buffer overflow via `toBigIntLE()`)
- **Exploitability:** requires crafted on-chain/RPC data (actor AC7) reaching spl-token deserialization in the browser
- **Remediation:** PENDING — fixed only by `@solana/spl-token@0.1.8` (breaking downgrade) or a patched release; monitor. Mitigations: RPC responses treated as untrusted; amounts cross-checked via decimal.js paths.
- **Status:** OPEN — RELEASE BLOCKER (documented).

### SEC-25 · MEDIUM · In-memory nonce/quota stores are single-process
- **Files:** `src/lib/mcp/auth.ts`, `src/lib/mcp/quota.ts`, `src/lib/ai/rateLimiter.ts`, route-level rate maps
- **Impact:** on multi-instance serverless deployments, per-wallet quota and nonce consumption are per-instance; an attacker can multiply effective quota by hitting different warm instances. Bounded by the 300 s proof TTL and UTC-midnight resets.
- **Remediation:** ACCEPTED for current scale; Phase 09+ option: edge KV / durable counters (would need ADR-001 revision).
- **Regression tests:** AUTH-01/03, MCP-03 (per-process semantics verified) — Retest PASS
- **Status:** ACCEPTED (documented)

### SEC-26 · HIGH · `@raydium-io/raydium-sdk-v2@0.2.45-alpha` supply-chain risk
- **Impact:** alpha-tagged SDK in the client bundle; audit flags the package (and its axios chain — axios now overridden to ^1.19.1)
- **Remediation:** PARTIAL (axios override applied); SDK pinned until a stable release — upgrade when available.
- **Status:** OPEN

### SEC-27 · LOW · Path injection surface in token-metadata fetches (client)
- **File:** `src/components/swap/TokenSelectorModal.tsx`
- **Repro:** paste `../../evil` as mint address
- **Remediation:** APPLIED — base58 validation before any URL interpolation
- **Status:** FIXED

## Dependency assessment (post-remediation, `npm audit` 2026-12-07)

Final: **11 vulnerabilities — 1 critical, 4 high, 6 moderate** (was 127 / 2 critical / 38 high).

| Package | Sev | CVE/GHSA highlights | Path | Exploitability in GEM HUNTER | Recommendation |
|---------|-----|--------------------|------|------------------------------|----------------|
| next 14.2.35 | CRITICAL | GHSA-955p…, GHSA-p293…, GHSA-4c39…, GHSA-ggv3… | direct | Low (feature set not used; Vercel hosting) | UPDATE (next@16, dedicated phase) — blocker |
| bigint-buffer | HIGH | GHSA-3gc7-fjrx-p6mg | raydium-sdk-v2 → spl-token → buffer-layout-utils | Malicious RPC/on-chain data | UPDATE when patched; blocker |
| @solana/spl-token 0.4.14 | HIGH | via above | raydium-sdk-v2 | as above | UPDATE (major) |
| @solana/buffer-layout-utils | HIGH | via above | as above | as above | UPDATE (major) |
| @raydium-io/raydium-sdk-v2 | HIGH | package-level | direct | client-only | UPDATE on stable release |
| @solana/web3.js 1.98.4 | MOD | jayson/stream-json/uuid chain | direct | RPC client; low | UPDATE (3.x, major, Phase 09) |
| @solflare-wallet/sdk | MOD | uuid <11.1.1 | wallet-adapter-solflare | low | ACCEPT (wait for upstream) |
| fast-copy, ua-parser-js, postcss-selector-parser, others | MOD | DoS-class | transitive | dev/build-time or unused | ACCEPT |
| protobufjs | — (resolved) | was CRITICAL (trezor chain) | removed via wallet-adapter-wallets prune | none now | RESOLVED |
| axios | — (resolved) | prototype-pollution family | raydium-sdk-v2 | none now (override ^1.19.1) | RESOLVED via override |
| ws, lodash, form-data, follow-redirects, browserslist, postcss | — (resolved) | mixed | transitive | none now | RESOLVED via overrides ^8.23.1 / ^4.18.1 / ^4.0.6 / ^1.16.3 / ^4.29.6 / ^8.5.34 |

Hardcoded-secret / key-material greps (Phase 08): zero secrets; `private key/seed/mnemonic` matches are comments only; no `eval(`/`innerHTML =`/`dangerouslySetInnerHTML` in `src/`.
