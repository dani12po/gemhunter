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
