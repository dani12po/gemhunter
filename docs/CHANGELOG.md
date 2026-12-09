# Changelog

Summary per upgrade phase. Commit hashes from the `master` branch. Full detail in `docs/reports/PHASE-0X-*.md`.

## Phase 01 — Repository audit (`aa1f9f1`)

Codebase-only audit, no feature changes. Deliverables: audit report, feature matrix, security findings (SEC-01..SEC-20, incl. 2 CRITICAL: Burn LP burned any token; `lockLpTokens` sent LP to an unrecoverable PDA), UI review, implementation status tracker. tsc & build PASS; 134 dependency vulnerabilities counted.

## Phase 02 — Product architecture (`ae90514`)

Six security fixes: Burn LP real Raydium CPMM check (SEC-01), `lockLpTokens` guard (SEC-02), `/api/upload` MIME+size+ratelimit+timeout (SEC-04), swap decimals resolution (SEC-03), modal decimals fix, network devnet-default. Chain adapter skeleton: `chain/types.ts`, `IChainAdapter`, `SolanaAdapter`/`EvmAdapter` stubs, 10-chain registry, risk types, subscription verifier skeleton. 7 ADRs + ARCHITECTURE.md.

## Phase 03 — UI/UX redesign (`ddc4a6e`, `dfed079`)

`gem.*` design tokens; 17 shared UI components; Header/Sidebar/TokenCard/TokenScanner/TokenSkeleton redesign; UX states (loading/empty/error/wallet-disconnected); Overview page; inline hex styles replaced in create-token; CSS breakpoints consolidated.

## Phase 04 — Multichain engines (`c5acb08`)

Full `SolanaAdapter` (9 methods). `EvmAdapter` stub for 8 EVM chains + Sui + TON placeholders. `calculateOpportunityScore` + `calculateRiskScore` (separate scores, reasons, confidence, missingData). `analyzeTokenRiskV2` + `checkMintAuthority`. `normalizeMarketData` + `batchFetchPairs`. Vitest harness, 24 passing tests.

## Phase 05 — Native AI intelligence (`a29adf5`, `43c0843`, `b650b58`)

Ollama proxy (`/api/ai/inference`), deterministic offline fallback, per-plan rate limiter, prompt builder with injection sanitization, AI Research page, 14 new tests. Follow-ups: sanitizer defaults, AiResponse disclaimer/requestId, wallet address removed from prompts.

## Phase 06 — On-chain subscriptions & economics (`80e9ea0`)

`SubscriptionVerifier` (mock mode), `/api/subscription/verify` + `/api/subscription/plans`, subscription page, `useEntitlement` hook, plan/contract/unit-economics spec docs, 9 new tests. Program remains MOCK (not deployed).

## Phase 07 — MCP agent platform (`27ab876`, `2f4e600`, `8cf0ac4`)

MCP gateway: 14 supported tools + 6 stubs, HMAC proof auth, per-plan quotas (10/100/1000/5000 per day), prompt-injection output sanitizer, developer page, 17 new tests (64 total). Follow-ups: quota field, double-sanitize, plan-enforcement test, empty `txBase64` enforced, nonce TTL, deduped quota table.

## Phase 08 — Security red team (`5052715`)

Threat model, security test plan, findings registry. Fixes: CSP/HSTS/Permissions-Policy in `vercel.json`; 10 KB params guard on `/api/mcp/call` (SEC-21); quota-key validation on `/api/ai/analyze` (SEC-22); Jupiter key moved fully server-side (`/api/jupiter/*`, SEC-05); real devnet default via `network/defaults.ts` (SEC-07); `escHtml` real escaping (SEC-10); dependency prune 127 → 11 vulns (wallet-adapter-wallets pruned — also fixes the Windows install blocker; unused `@pinata/sdk` removed; npm overrides added). 26 security tests (97 total). Open blockers: SEC-23 (next 14.2.35 CVEs), SEC-24 (bigint-buffer), SEC-26 (raydium alpha SDK).

## Phase 09 — Documentation, deployment & handover (this commit)

README rewrite (honest feature status matrix), new docs: INSTALLATION, CONFIGURATION, CHAIN_SUPPORT, SCANNER, SECURITY_ENGINE, TRADING, SUBSCRIPTION, MCP_SETUP, API_REFERENCE, CHANGELOG, KNOWN_LIMITATIONS, INCIDENT_RESPONSE, DEPLOYMENT. Verification: tsc PASS, vitest 97/97 PASS, build PASS (after `.next` clean).

---

## Upgrade Prompt Pack (upgrade/pro-redesign, 2026)

Pekerjaan ini terjadi di branch `upgrade/pro-redesign` mulai dari commit 2ed8a2f (baseline).

### P01 — Security Hotfix (commits c96d7cd, 6b6662c)

GH-S01: `.continue/` cleaned, `.gitignore` updated, `scan-secrets.mjs` added. GH-S02/S10: wallet-bound HMAC challenge + Ed25519 verify (`/api/auth/challenge`, `/api/auth/session`); `timingSafeEqual` di semua HMAC compare; proof.sub = walletAddress. GH-S04: `/api/ai/inference` rate-limited + prompt length cap. GH-S05: `/api/upload` magic-bytes + auth + zod + generic errors. GH-S09: `bs58`, `@noble/curves` dideklarasikan eksplisit di package.json. Next.js upgraded 14→15.5.29 (critical CVE ditutup). 109 tests (dari 97).

### P02 — Foundation Tooling (commits e3e8c0f, f573ed8, fb16123, 59c8490, 64218e6, b0cf444)

GH-S13/F01: satu sumber env (`src/lib/env/*`) zod-validated; RPC vars dipersatukan; fee wallet dari env; deprecated aliases dengan console.warn. GH-F11: `src/lib/explorer.ts` helper dengan cluster=devnet. GH-F15: ESLint flat config (0 error, 83 warnings); script test+lint+check+build; CI GitHub Actions. GH-S08: dependency prune, 0 critical. GH-F16: .gitignore cleanup. 123/123 tests PASS.

### P03 — Design System (commits 83266cb, 29372b0, 4649646, 9e42367, 2c22a0a, 4c03ac0, 5ef10c1, bf9b1b7)

GH-D01..D04: Inter+JetBrains Mono via next/font; design tokens `--gh-*`; 19 UI components (Button, Badge, Card, Input, Dialog, DataTable, PageHeader, ScoreRing, RiskMeter, Banner, TxLink, etc.); GemButton + btn-classic dihapus; raw hex = 0.

### P04 — App Shell & Routing (commits ebe0932, d7a1533, 6190950, 0d62bc9, b741dd9, 34ed668)

GH-F08/F09: unified AppShell (sidebar+topbar+bottombar mobile) via route group `(app)`; redirect lama (dashboard/scanner, burn-liquidity, create-token, developer) → 308; favicon/OG/robots/sitemap/manifest; SEO metadata; lang="en".

### P05 — Landing Page (commits a3e41de, 6564029, deb39f2)

GH-F10/D07: 12 seksi landing (MarketingNav → Hero → IntegrationStrip → LiveSnapshot → FeatureGrid → HowItWorks → RiskTransparency → SecuritySection → PricingTeaser → Faq → FinalCta → Footer). wallet-adapter = 0 di marketing routes. 263/269 tests PASS.

### P06 — Scanner Rework (commits dcb0974, e510be9, 4c529ca, 31540e8, 6b1bd07)

GH-F02: scoring edge cases (mcap=0, ageHours=0). GH-F03: narrative.ts word-boundary regex, single source. GH-F04: scanner tanpa gate wallet. GH-F05: useMarketFeed (React Query, 15s, refetchIntervalInBackground=false, batch DexScreener). 397/397 tests PASS.

### P07 — Trading Pages (commits 231275d, 65b9090, b3ae6cc, 27c4ab5, 58862dc, 878cef9, 8ca878b, 62827eb)

GH-S03: fee ATA derivasi server-side di `lib/fees/jupiterFee.ts`. GH-F12: satu RPC call untuk semua token balances. GH-F13: liquidity 1454→229 baris/file, wizard create-token, feature/burn-lp. GH-F14: alert(=0, toast sonner text-only. GH-S12: UI lock LP dihapus. TradingNetworkBanners + useNetworkGuard. 397/397 tests PASS.

### P08 — Pages Polish (commits 3e94e31, 3ca286e, b902771, 164c24c, a13810b, 139c56c)

Overview page dengan real data; AI Research page terstruktur; PlanComparison shared untuk pricing+app; Developers page 2-col API docs; Settings page version+security link; design tokens final; check-no-raw-hex error mode.

### P09 — Backend Hardening (commits ab21405, fb3ff4a, 407291a, 62607fd, fd5ff65, 51e77bc, 8b96cfa, 010c4d4)

GH-S06: unified `rateLimit.ts` (Upstash Redis optional + in-memory LRU 10K); 15 rate limit configs; semua 13+ route handler updated. GH-S07: CSP nonce middleware (Report-Only), /api/csp-report, unsafe-eval removed in production. GH-S11: `log.ts` JSON structured + PII redaction; console.log di route handlers = 0. `respond.ts` uniform API shape. /api/health endpoint. 427/427 tests PASS.

### P10 — QA & Release Gate (this entry)

Independent verification: tsc 0 / lint 0 / vitest 427/427 / build PASS / scan-secrets 0 / check-no-raw-hex 0 / contrast PASS. Audit matriks GH-S01..S13/F01..F18/D01..D10 diverifikasi. E2E test files dibuat (e2e/). lucide-react type declaration fix (incomplete install). Verdict: **READY FOR INTERNAL BETA ONLY** (lihat FINAL_RELEASE_REPORT.md).

