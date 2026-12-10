# Known Limitations

Honest inventory of what does not work, is mock, or is degraded. Consumers of this documentation should read this before trusting any feature.

Last updated: Evolution Pack Phase 09-10 (Deployment + QA Gate). Removed: items fixed in Phases 01-09. Added: open items confirmed in Phase 10.

## Chains & trading

1. **EVM not implemented.** All `EvmAdapter` methods throw `UnsupportedCapabilityError` (Ethereum, BNB, Base, Arbitrum, Polygon, Avalanche). Sui and TON have no adapter at all.
2. **No cross-chain swap / bridge.** `bridge.*` MCP tools are stubs returning `NOT_SUPPORTED`.
3. **Solana swap is quote-only in the adapter.** `buildSwap` returns a Jupiter quote with `txBase64` always empty; the unsigned transaction is built by `/api/jupiter/swap` and signed in the wallet.
4. **Burn-liquidity is restricted to Raydium CPMM pools.** LP tokens from other DEXes cannot be burned (mint-authority guard).
5. **`lockLpTokens` is disabled.** Guard throws — it previously sent LP to an unrecoverable PDA (SEC-02). Needs a verified escrow program.
6. **Pool reserve amounts from `discoverPairs` are always `'0'`** (DexScreener API limitation).

## Subscription

7. **Subscription program is MOCK.** Not deployed on-chain; with `MOCK_SUBSCRIPTION_PROGRAM_ID` set, plans come from `MOCK_WALLET_PLAN_MAP`; in production all users effectively resolve to free. Audited program required before any real billing.

## Risk & data quality

8. **`top10HolderPercent` precision fixed (GH-A07, Phase 01).** The previous integer-division calculation truncated small percentages to 0 (e.g. 3/1000 → 0, not 0.3%). Fixed in Phase 01 by using basis-points arithmetic (multiply 10000n before integer div, then ÷100). Values below 1% now display correctly to 2 decimal places.
9. **Liquidity lock evidence is never available** — the risk score unconditionally adds 20 conservative points to every token.
10. **Wallet history is partial** — basic RPC-based activity only; no indexer-grade history, no internal transfers.
11. **DexScreener data can be stale or manipulated** (wash trading inflates volume ratios, the main scanner scoring input). Scanner rate-limit exposure is client-side (SEC-08, open).
12. **CSV export formula injection escape (GH-A09, FIXED P06).** `sanitizeCsvCell()` in `src/hooks/useScanner.ts` prefixes cells starting with `= + - @ \t \r` with an apostrophe. Fixed in Phase 06 (P06).
13. **`API_PUMPFUN_GRADUATED`** points to the same DexScreener endpoint as `API_LATEST_PROFILES` — no separate "graduated" data is available from DexScreener API; label is cosmetic (GH-F06, partial).

## AI

14. **AI offline fallback is the default.** Without a reachable Ollama server, responses come from the deterministic analyzer (templated prose).
15. **Evidence grounding is placeholder** — `/api/ai/analyze` does not yet fetch real-time market data (deferred); prompts use minimal/placeholder evidence.
16. **In-browser (WebLLM) inference not implemented**; no streaming responses.

## Security & operations

17. **27 dependency vulnerabilities remain (0 critical, 4 high, 23 moderate)** — Prompt 02 upgraded `next` to 15.5.29 (closing the critical/high Next advisories). The remaining highs are the `bigint-buffer` overflow chain via `@solana/spl-token` → `@raydium-io/raydium-sdk-v2` alpha, plus deprecated-`uuid` transitives. All are accepted risk decisions with technical rationale in `docs/SECURITY_FINDINGS.md` — fixing them requires replacing the Raydium SDK, which is out of scope (R8).
18. **Single-instance in-memory rate limiting / quotas / nonces.** On multi-instance serverless deployments, per-wallet quotas and rate limits are per-instance and not consistent across instances (SEC-25, accepted). Upstash Redis backend is optional and not tested without real credentials.
19. **No database by design** (ADR-001): user preferences do not sync across devices; no durable user history; revocation relies on short-lived signed credentials.
20. **CSP is Report-Only, not enforced.** `Content-Security-Policy-Report-Only` is set in middleware; switch to `Content-Security-Policy` after verifying 0 violations on live traffic (see PROMPT-09-REPORT AC3).
21. **Platform fee (GH-S03) not verified on-chain.** Server-side ATA derivation is implemented in `lib/fees/jupiterFee.ts` but has not been tested with a real Jupiter swap on devnet or mainnet. Manual test required before enabling paid swaps.
22. **Coverage below 85% for:** `format.ts` (70%), `scoring.ts` (60%), `storage.ts` (62%), `lib/api/respond.ts` (46%). These are pre-existing gaps, not regressions.
23. **Playwright E2E and Lighthouse not run.** Test files exist in `e2e/` but require a Chromium browser download to execute. Lighthouse requires a running production server.
24. **`create-token` supply float-parsed in some paths** (SEC-12, partial) — wizard UI uses BigInt but some validation paths still parse float.

## Evolution Phase 01 additions (GH-A03, GH-A04, GH-A10, GH-A11)

25. **AI/MCP quota in-memory per-instance (GH-A03).** AI quota (`src/lib/ai/rateLimiter.ts`) and MCP quota are stored in separate in-memory Maps, reset on cold start, and are not consistent across Vercel instances. The final architecture requires a canonical on-chain quota ledger; this implementation is a placeholder. Do not advertise quota enforcement as globally consistent.
26. **Subscription program still mock (GH-A04).** No subscription contract is deployed on-chain. All users resolve to free tier. Paid plans MUST NOT be activated or advertised as live before the program is audited and deployed. See `docs/SUBSCRIPTION.md` and the `MOCK_SUBSCRIPTION_PROGRAM_ID` env flag.
27. **CSP still Report-Only (GH-A10).** `Content-Security-Policy-Report-Only` header is set in middleware. It is not enforced. Monitor CSP reports at the `/api/csp-report` endpoint on staging before switching to enforcement mode.
28. **E2E and Lighthouse not in CI (GH-A11).** Playwright E2E tests exist in `e2e/` but Chromium is not installed in the CI environment and no step runs them. Lighthouse requires a live server. Neither is a release gate today — this is a known gap that must be closed before production launch.

## Deployment (new in Phase 09)

29. **Vercel Free tier function limit.** Vercel Hobby plan allows approximately 12 serverless function slots. GEM HUNTER has approximately 15–17 API routes. Upgrade to Vercel Pro or consolidate routes before deploying to Hobby. Verify exact limit against current Vercel docs at deployment time.
30. **No always-on worker on Vercel.** Continuous monitoring features (alerts, smart-money tracking, portfolio snapshots) cannot run on Vercel serverless. A separate self-hosted worker would be required. See `docs/OPTIONAL_WORKER.md`. No worker is implemented yet.
31. **In-memory caches reset on cold start.** The DexScreener LRU cache (500 entries, 5-min TTL) is per-instance. Cold-start requests always fetch from DexScreener. This is acceptable for current load but means the first request after a cold start is slower.
32. **Vercel Free tier limits must be re-verified at deployment time.** Values listed in `docs/DEPLOYMENT_CHECKLIST.md` are approximations. Verify function count, timeout, and bandwidth limits against current Vercel documentation before deploying.

## Product gaps (planned, not present)

Smart money tracking, alerts/webhooks, portfolio snapshot, market overview — all exist only as MCP catalogue stubs. No notifications beyond browser gem alerts. No mobile app.

## Upgrade Pack additions (P08, 2026-12-10)

33. **GeckoTerminal terms unverified (P04).** GeckoTerminal API is used for OHLCV and chart data. The owner must review GeckoTerminal's terms of service before commercial use. Free/non-commercial use may be acceptable; verify before monetising.
34. **Holder data = top largest accounts via RPC, not a full holder list.** `getTokenLargestAccounts` returns only the ~20 largest token accounts. This is not a complete holder list and cannot distinguish wallets from protocol-owned accounts. Labelled as "top accounts" in the UI.
35. **Trial engine uses HMAC-signed cookie — abuse-resistance, not strong identity.** The 2-use-per-feature trial is enforced server-side via a signed visitor cookie. It prevents casual abuse but can be bypassed by clearing cookies or using private browsing. It is not equivalent to identity verification. See `src/lib/trial/`.
36. **Alerts active only while the browser tab is open (no worker).** Price and whale alerts implemented in the terminal workspace fire only while the tab is active. There is no background service worker or push notification infrastructure. Closing the tab stops all alerts.
37. **AI route uses real market evidence but Ollama must be self-hosted.** `/api/ai/analyze` now fetches real DexScreener evidence before constructing the prompt, but the actual LLM inference requires a self-hosted Ollama server. Without it, responses fall back to the deterministic analyzer. No cloud LLM key is used by default.
38. **Vercel function count exceeds Hobby plan limit.** 26 serverless API routes are deployed. Vercel Hobby allows approximately 12 functions. Vercel Pro is required, or routes must be consolidated. Confirmed in P08-GATES.txt.
39. **npm audit: 27 vulnerabilities (0 critical, 4 high, 23 moderate).** The 4 high-severity issues are the `bigint-buffer` overflow chain via `@raydium-io/raydium-sdk-v2` alpha. No stable replacement exists. All are accepted risk — see `docs/SECURITY_FINDINGS.md`.
40. **E2E Playwright specs exist but Chromium is not installed in CI.** Specs added in P08 (`e2e/landing.spec.ts`, `e2e/terminal.spec.ts`, `e2e/token.spec.ts`, `e2e/accessibility.spec.ts`) must be run manually: `npx playwright install chromium --with-deps && npx playwright test`.
41. **Lighthouse not in CI.** Run manually after `npm run build && npm start`: `npx lighthouse http://localhost:3000 --only-categories=performance,accessibility`.

## Items fixed in Evolution Phases 01-09 and Upgrade Pack P01-P08 (removed from limitations)

- **ESLint not configured** — fixed in Phase 02 / Upgrade P02 (flat config, 0 errors).
- **btn-classic raw hex** — fixed in Upgrade P03 (all raw hex replaced with design tokens).
- **No motion library** — fixed in Upgrade P02 (Framer Motion added; system motion hooks).
- **TypeScript strict mode not enabled** — fixed in Phase 02.
- **No `tsconfig.json` paths** — configured in Phase 02.
- **DexScreener called directly from browser** — fixed in Phase 03 (server-side proxy via `/api/market/`).
- **No address namespace detection** — fixed in Phase 01 (`src/lib/chain/detectAddress.ts`).
- **No provenance on market data** — fixed in Phase 03 (`DataProvenance` type).
- **`top10HolderPercent` integer truncation** — fixed in Phase 01 (basis-points arithmetic).
- **CSV formula injection** — pre-fixed in P06, confirmed in Phase 01.
- **MRR arithmetic errors in UNIT_ECONOMICS.md** — fixed in Phase 01.
- **MIT license claim in README** — fixed in Phase 01.
- **next@14 critical CVEs** — fixed in Phase 02 (upgraded to next@15.5.29).
- **No auth replay protection** — fixed in Phase 02 (nonce-based auth).
- **No CORS policy** — fixed in Phase 02.
- **No Zod schema validation** — fixed in Phase 03.
- **No request timeouts** — fixed in Phase 03 (8s timeout on DexScreener).
- **No circuit breaker** — fixed in Phase 03 (DexScreener circuit breaker).
- **No MCP server** — implemented in Phase 06 (`/api/mcp`).
- **No chain capability matrix** — implemented in Phase 04 (`docs/CHAIN_SUPPORT_MATRIX.md`).
