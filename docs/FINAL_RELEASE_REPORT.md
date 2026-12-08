# GEM HUNTER — Final Release Report (Phase 10)

**Date:** 2026-12-07 (verification run) · **Verifier:** independent release gate (Phase 10)
**Verdict: 🔴 NOT READY for production release.** Details and required remediations below. All command outputs in this report are actual, captured during the verification run — nothing is simulated.

---

## 1. KEPUTUSAN AKHIR — NOT READY

The application is in a **release-candidate state**: all 97 unit tests pass, typecheck passes, the production build succeeds, no database, no external AI provider, no private-key handling, and the MCP gateway enforces auth/plan/quota/size guards correctly. However, the following **hard blockers** prevent a production release:

| #   | Blocker                                                                                                                                                                                                                                                                                                                                                                                                               | Evidence                                                                                                                                                             |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **SEC-23 (CRITICAL)** — `next@14.2.35` sits in a vulnerable audit range; `npm audit` currently reports 1 critical advisory against `next`                                                                                                                                                                                                                                                                             | `npm audit --json` → `critical: 1` (package `next`)                                                                                                                  |
| 2   | **SEC-24 (HIGH)** — `bigint-buffer` buffer overflow via `@raydium-io/raydium-sdk-v2 → @solana/spl-token@0.4.14 → @solana/buffer-layout-utils`                                                                                                                                                                                                                                                                         | audit: `bigint-buffer :: high`                                                                                                                                       |
| 3   | **SEC-26 (HIGH)** — `@raydium-io/raydium-sdk-v2@0.2.45-alpha` alpha SDK with transitive high chains                                                                                                                                                                                                                                                                                                                   | audit: `@raydium-io/raydium-sdk-v2 :: high`, `@solana/spl-token :: high`, `@solana/buffer-layout-utils :: high`                                                      |
| 4   | **Dependency audit regression** — `npm audit` now reports **28 vulnerabilities (1 critical, 4 high, 23 moderate)**, up from the 11 documented in Phase 08. New moderate advisories hit `@metaplex-foundation/umi-*`, `@solana-mobile/*`, `@solana/wallet-adapter-*`, `@solana/web3.js`, `jayson`, `stream-json`, `uuid` chains. `docs/KNOWN_LIMITATIONS.md` and `README.md` still claim "11 vulnerabilities" — stale. | `npm audit --json` metadata (this report, Section 9)                                                                                                                 |
| 5   | **Subscription program is MOCK** — not deployed on-chain, not audited. In production all users resolve to the free plan; paid plans cannot be sold.                                                                                                                                                                                                                                                                   | `src/lib/subscription/verifier.ts` (mock mode gated by `MOCK_SUBSCRIPTION_PROGRAM_ID` + `NODE_ENV !== 'production'`); `docs/SUBSCRIPTION.md` "Current status — MOCK" |
| 6   | **ESLint is not configured** — `npm run lint` cannot run, so the "lint" gate of the release checklist is unmet.                                                                                                                                                                                                                                                                                                       | Phase 01 finding, still open (KNOWN_LIMITATIONS #22)                                                                                                                 |
| 7   | **Uncommitted working-tree changes** — `src/app/burn-liquidity/page.tsx`, `src/app/liquidity/page.tsx`, `src/app/globals.css` have 244 insertions / 299 deletions that belong to no phase commit. The release artifact cannot be reproduced from `git` alone.                                                                                                                                                         | `git status --short`, `git diff --stat`                                                                                                                              |

**Required before production:**

1. Resolve SEC-23 (Next.js 16 migration or a signed, documented risk acceptance by the product owner).
2. Resolve or formally accept SEC-24 and SEC-26 (spl-token chain, raydium-sdk-v2 stable).
3. Re-run the dependency prune so audit returns to ≤ the Phase 08 baseline or better, and update KNOWN_LIMITATIONS/README with the real number.
4. Deploy and independently audit the on-chain subscription program (or ship with paid plans fully disabled and undisclosed).
5. Set up ESLint and make `npm run lint` part of CI.
6. Commit or discard the pending working-tree changes; tag a clean release commit.

---

## 2. Commands executed — actual results

| Command                                         | Result                                                                                                                                                                                                                                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx vitest run`                                | **PASS** — 7 test files, **97/97 tests passed**, 3.72 s                                                                                                                                                                                                                               |
| `node node_modules/typescript/bin/tsc --noEmit` | **PASS** — exit 0, 0 errors                                                                                                                                                                                                                                                           |
| `npm run build`                                 | **PASS** — exit 0; static routes: `/`, `/burn-liquidity`, `/create-token`, `/dashboard/scanner`, `/developer`, `/liquidity`, `/settings`, `/subscription`, `/api/subscription/plans`; dynamic: `/api/ai/*`, `/api/jupiter/*`, `/api/mcp/*`, `/api/subscription/verify`, `/api/upload` |
| `npm audit --json`                              | **28 vulnerabilities: 1 critical, 4 high, 23 moderate** (see §9)                                                                                                                                                                                                                      |
| `npm run lint`                                  | **NOT RUNNABLE** — ESLint not configured (open finding)                                                                                                                                                                                                                               |
| dev server                                      | **NOT started** (gate rule: verification only)                                                                                                                                                                                                                                        |

---

## 3. What was implemented (per module)

- **Multichain engines (Phase 04):** `ChainRegistry` with 10 chain entries; `SolanaAdapter` fully implemented (9 capabilities, circuit breaker, resilient fetch with retry/backoff/429 handling); `EvmAdapter` is a pure stub — every method throws `UnsupportedCapabilityError`; Sui/TON have registry entries only. `calculateOpportunityScore`, `calculateRiskScore`, `analyzeTokenRiskV2`, DexScreener normalizers.
- **Native AI (Phase 05):** `/api/ai/inference` Ollama proxy (server-side only, default `http://localhost:11434`, model `llama3.2:3b`); `inferenceClient.ts` calls only that proxy and falls back to the deterministic `offlineAnalyzer`; `InputSanitizer` prompt-injection defense; per-plan daily AI quota (3/20/100/400) with UTC-midnight reset; AI Research page.
- **Subscriptions (Phase 06):** `SubscriptionVerifier` with mock mode, on-chain PDA deserialization (91-byte layout, version check, USDC mint check), in-memory 60 s cache, `fallback_free` on every error path; HMAC-signed entitlement proof with **300 s TTL**; `/api/subscription/verify` + `/api/subscription/plans`; subscription UI page.
- **MCP gateway (Phase 07):** 20 tools catalogued (14 supported, 6 stubs); `/api/mcp/call` with auth-proof verification, plan gating, per-wallet daily quota (free=10, starter=100, pro=1000, elite=5000), wallet+IP rate limits (60/min, 100/min), **10 KB serialized-params guard**, output sanitizer, per-tool timeouts; nonce endpoint `/api/mcp/auth/nonce`.
- **Security red team (Phase 08):** CSP/HSTS in `vercel.json`; Jupiter API key moved server-side behind `/api/jupiter/quote` + `/api/jupiter/swap`; devnet-default network resolution; 26 security tests; dependency prune 127 → 11 vulns (now regressed to 28 — see §9).
- **Docs (Phase 09):** 13 documents + README rewrite with honest feature-status matrix.
- **UI (Phase 03):** `gem.*` design tokens in `tailwind.config.js`; 17 shared UI components; all 9 pages + SwapUI use the shared library; zero `bg-gradient` usage, zero `backdrop-blur`/glassmorphism in `src/`.

## 4. What was preserved from the original code

- The entire original Solana feature set: token scanner (DexScreener, 15 s interval), opportunity/risk scoring, Jupiter swap (quote + unsigned tx), Raydium CPMM add/remove liquidity, SPL token creation with Pinata IPFS logo upload, burn-LP (now guarded), wallet-adapter integration (Phantom/Solflare only), original branding colors (`solana.purple/green` tokens retained alongside `gem.*`).
- No database was ever introduced (ADR-001) — cache/state is in-memory or localStorage only.
- Client-side wallet signing model unchanged: the server never signs or broadcasts.

## 5. Chain & feature matrix

| Chain                                             | Status                                                                         | Evidence                                                 |
| ------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------- |
| Solana mainnet-beta                               | **active** (all 9 capabilities incl. buildSwap)                                | `registry.ts` entry: `supported: true, status: 'active'` |
| Solana devnet                                     | **active**                                                                     | same                                                     |
| Ethereum, BNB, Base, Arbitrum, Polygon, Avalanche | **planned** — `EvmAdapter` throws `UnsupportedCapabilityError` on every method | `src/lib/chain/evm/index.ts`                             |
| Sui, TON                                          | **planned** — registry entries only, no adapter                                | `registry.ts`                                            |
| Cross-chain bridge                                | **unsupported** — `bridge.*` MCP tools return `NOT_SUPPORTED`                  | catalogue (6 stubs)                                      |

`docs/CHAIN_SUPPORT_MATRIX.md` is consistent with the registry (verified line-by-line against `REGISTRY` statuses).

## 6. Subscription plan matrix (status: **MOCK**)

| Plan    | Price  | Period                            | AI req/day | MCP calls/day |
| ------- | ------ | --------------------------------- | ---------- | ------------- |
| Free    | $0     | perpetual                         | 3          | 10 (code)     |
| Starter | $4.99  | 7-day one-time pass, non-renewing | 20         | 100           |
| Pro     | $19.99 | 30 days, manual renewal           | 100        | 1,000         |
| Elite   | $99.00 | 30 days, manual renewal           | 400        | 5,000         |

- Disclosed in `docs/SUBSCRIPTION.md` and `docs/PRICING_AND_FEATURES.md`: 7-day $4.99 pass is explicitly labeled a paid pass, not a trial; no auto-renewal; every renewal requires a fresh signed transaction; "this service does not auto-charge your wallet."
- **No recurring payment path exists in code** — payment is a single user-signed USDC transfer; there is no scheduler, no token approval reuse, no server-initiated charge.
- Grep for `trial` in `src/`: 0 matches.
- ⚠️ Minor inconsistency: `PRICING_AND_FEATURES.md` feature matrix says Free = **0** MCP calls/day, but `src/lib/mcp/quota.ts` sets free = **10** and the gateway allows free-plan read tools. Code wins; the doc should be corrected.
- **Program not deployed.** In production (no mock env), every wallet verifies to free. This is a release blocker for any paid offering.

## 7. AI model deployment details

- Self-hosted **Ollama** only (`OLLAMA_BASE_URL`, default `http://localhost:11434`; `OLLAMA_MODEL`, default `llama3.2:3b`). The browser never contacts Ollama directly — only the Next.js server proxies via `/api/ai/inference`.
- **Zero external AI provider paths:** grep of `src/` for `openai|anthropic|gemini|cohere|api.openai.com|api.anthropic.com` → 0 matches.
- Offline deterministic analyzer guarantees a response when Ollama is down (default mode today).
- Hardware (from `docs/AI_ARCHITECTURE.md`): CPU-only llama3.2:3b → 16 GB RAM; GPU 3B → 4 GB VRAM; GPU 8B → 8 GB VRAM. Model licenses: Llama 3.2 (Meta, review per-use threshold), Mistral 7B (Apache 2.0).
- Known gap: evidence grounding is placeholder; no caching; no streaming; WebLLM deferred.

## 8. Unit economics (summary of `docs/UNIT_ECONOMICS.md`)

- Assumptions: $0.001/AI request (self-hosted estimate), $0.0002/RPC verify, $20/mo Vercel Pro, $1,250/mo amortized audit, 10% churn. FTE excluded (TBD).
- Fixed cost (excl. FTE): **$1,270/mo → break-even ≈ 90–100 paying subscribers** at the modeled mix (60% Starter / 35% Pro / 5% Elite, average usage 20% of quota).
- Margins at max usage: Starter 87.9%, Pro 84.8%, Elite 87.8%. Gross MRR at 100 subs ≈ $1,397.60.
- All figures are estimates and flagged as such in the doc; benchmark section is a placeholder.

## 9. Security findings before/after + current audit

**Before (Phase 01):** 134 dependency vulnerabilities (4 critical); 2 CRITICAL logic bugs (SEC-01 burn-LP, SEC-02 lockLpTokens); client-exposed Jupiter key; mainnet-by-default; no CSP/HSTS.
**After Phase 08:** 11 vulns; all Critical/High code findings FIXED with regression tests in `src/lib/__tests__/security.test.ts` (part of the 97 passing).
**Current re-verification (this gate):**

- `npm audit`: **28 (1 critical / 4 high / 23 moderate)**. Critical: `next`. High: `bigint-buffer`, `@solana/buffer-layout-utils`, `@solana/spl-token`, `@raydium-io/raydium-sdk-v2`. The moderate growth vs Phase 08 comes from newly published advisories against `@metaplex-foundation/umi-*` (6), `@solana-mobile/*` (2), `@solana/wallet-adapter-*` / wallet-standard family (8), `@solana/web3.js`, `jayson`, `stream-json`, `uuid`, `@solflare-wallet/sdk`.
- Open release blockers unchanged: **SEC-23, SEC-24, SEC-26**, plus **mock subscription program** (SEC-06 partial).
- Accepted/documented: SEC-25 (in-memory single-instance rate limits).
- Open MEDIUM (non-blocking but should be scheduled): SEC-08 (scanner rate-limit exposure), SEC-11 (CSV injection), SEC-12 partial (float-parsed supply in create-token), SEC-14 (devnet explorer links), SEC-16 partial, SEC-18/19/20 LOW.
- Private-key handling: grep `privateKey|seedPhrase|mnemonic|Keypair.fromSecretKey` in `src/` → **0 matches**. Swap MCP handler returns `txBase64: ''` always, with `requiresUserSignature: true`; no `sign`/broadcast code in `src/lib/mcp/handlers/swap.ts`.

## 10. Docs vs implementation — spot-check (5 docs)

- **README.md** — feature/chains matrix matches code; status honest (mock subscription, EVM planned). ⚠️ Says "11 dependency vulnerabilities" — stale (now 28).
- **CONFIGURATION.md** — correctly discloses the dual mainnet RPC variables (`NEXT_PUBLIC_RPC_URL` used by `SolanaProvider`/liquidity page vs `NEXT_PUBLIC_MAINNET_RPC_URL` used by `network/defaults.ts`) and that `NEXT_PUBLIC_PLATFORM_FEE_WALLET` is **not read by any code** — the fee wallet `GFK2JG…` is hardcoded in `src/lib/constants.ts` (`PLATFORM_FEE_WALLET`) and wired in `SwapUI.tsx`.
- **API_REFERENCE.md** — endpoints match built routes (upload, ai/analyze, ai/inference, subscription/verify, jupiter/quote, jupiter/swap, mcp/*). Consistent.
- **TRADING.md** — server-side Jupiter proxy, unsigned-tx-only flow, 50 bps fee: matches `src/app/api/jupiter/*` and `SwapUI.tsx`.
- **KNOWN_LIMITATIONS.md** — items verified against code (EVM stub, quote-only adapter, mock subscription, in-memory limits, no-DB). ⚠️ Vulnerability count stale (28 vs 11). ⚠️ Free-plan MCP quota mismatch with `PRICING_AND_FEATURES.md` (10 vs 0).

## 11. Environment & secrets

- `.env.local.example` reviewed: all secrets server-side (`JUPITER_API_KEY`, `PINATA_*`, `SUBSCRIPTION_VERIFIER_SECRET`, `SOLANA_RPC_URL`, `OLLAMA_*`, `ALLOWED_ORIGIN`); `NEXT_PUBLIC_*` limited to non-sensitive network config. Phase 09 gaps (missing OLLAMA_*/ALLOWED_ORIGIN/SOLANA_RPC_URL) were fixed — all three are now present in the example.
- No hardcoded secrets found in `src/` (grep of env usage shows only non-secret defaults).
- ⚠️ `MOCK_SUBSCRIPTION_PROGRAM_ID=mock` is pre-filled in the example — convenient for dev, but the file should more loudly warn not to set it in production (it is disabled by `NODE_ENV !== 'production'` in code, so production impact is nil; defense is the env check).

## 12. MCP compatibility & quotas

- 20 tools catalogued; 14 supported, 6 stubs (bridge, smart-money, alerts, portfolio, market-overview family).
- Auth: HMAC entitlement proof (nonce + wallet signature → proof, 300 s TTL), verified server-side before dispatch.
- Plan enforcement: `isPlanSufficient(plan, toolDef.minPlan)` with 403 `PLAN_REQUIRED`; quota per wallet per day with 429 + `retryAfter`; 10 KB params guard; 60 req/min per wallet + 100 req/min per IP; per-tool timeout with 504; output sanitizer on every response; restrictive CORS (explicit origin, never wildcard).
- Limitation: all counters in-memory per process (SEC-25, accepted) — quotas are per-instance on serverless.

## 13. Rollback & incident response

- `docs/DEPLOYMENT.md` §7 and `docs/INCIDENT_RESPONSE.md` both contain a rollback procedure: Vercel promote-previous-deployment / `vercel rollback`, configuration-only (no data migration by design), plus secret rotation steps. Verified present and coherent.

## 14. Deployment instructions (summary — full detail in DEPLOYMENT.md)

1. `npm install` → `cp .env.local.example .env.local` → set `NEXT_PUBLIC_NETWORK`, mainnet RPC (both variables), `JUPITER_API_KEY`, `SUBSCRIPTION_VERIFIER_SECRET`, `ALLOWED_ORIGIN`.
2. `npm run build` → deploy (Vercel recommended; CSP/HSTS come from `vercel.json`).
3. Run Ollama on the host/GPU box (`ollama pull llama3.2:3b`) and set `OLLAMA_BASE_URL` if AI Research should run in model mode.
4. **Do not** sell paid plans until the subscription program is deployed and audited.
5. Rollback: promote previous Vercel deployment (procedure in INCIDENT_RESPONSE.md).

## 15. Known limitations & blockers (final list)

1. 28 dependency vulnerabilities (1 critical, 4 high, 23 moderate) — SEC-23/24/26 blockers plus new moderate advisories.
2. Subscription program MOCK — no real billing.
3. EVM stub; Sui/TON absent; no bridge.
4. Solana adapter swap is quote-only (unsigned tx assembled by `/api/jupiter/swap`).
5. Single-instance in-memory rate limits/quotas/nonces.
6. No database by design (no cross-device sync, no durable history).
7. Offline AI analyzer is the default; evidence grounding placeholder.
8. ESLint not configured.
9. Dual mainnet RPC env vars; fee wallet hardcoded (NEXT_PUBLIC_PLATFORM_FEE_WALLET unused).
10. Open MEDIUM/LOW: SEC-08, SEC-11, SEC-12 (partial), SEC-14, SEC-16 (partial), SEC-18, SEC-19, SEC-20.
11. Uncommitted working-tree changes (3 files) — release artifact not reproducible from git.
12. Doc staleness: vuln count (README, KNOWN_LIMITATIONS); Free MCP quota mismatch (PRICING_AND_FEATURES vs code).

---

**Bottom line:** engineering quality gates (tests, types, build, no-secrets, no-DB, no-external-AI, MCP guards) all pass, but the unresolved Critical/High dependency findings, the mock billing program, the audit regression (28 vulns), and the missing lint gate make this **NOT READY for production**. It is suitable as an internal/beta release with paid plans disabled.
