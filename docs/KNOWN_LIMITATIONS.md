# Known Limitations

Honest inventory of what does not work, is mock, or is degraded. Consumers of this documentation should read this before trusting any feature.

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

8. **`top10HolderPercent` uses integer division.** Values below 1% truncate to 0 (e.g. 3/1000 → 0, not 0.3%) — documented in `src/lib/scanner/riskAnalyzer.ts`.
9. **Liquidity lock evidence is never available** — the risk score unconditionally adds 20 conservative points to every token.
10. **Wallet history is partial** — basic RPC-based activity only; no indexer-grade history, no internal transfers.
11. **DexScreener data can be stale or manipulated** (wash trading inflates volume ratios, the main scanner scoring input). Scanner rate-limit exposure is client-side (SEC-08, open).
12. **CSV export does not sanitize formula injection** (SEC-11, open).

## AI

13. **AI offline fallback is the default.** Without a reachable Ollama server, responses come from the deterministic analyzer (templated prose).
14. **Evidence grounding is placeholder** — `/api/ai/analyze` does not yet fetch real-time market data (deferred); prompts use minimal/placeholder evidence.
15. **In-browser (WebLLM) inference not implemented**; no streaming responses.

## Security & operations

16. **27 dependency vulnerabilities remain (0 critical, 4 high, 23 moderate)** — Prompt 02 upgraded `next` to 15.5.29 (closing the critical/high Next advisories). The remaining highs are the `bigint-buffer` overflow chain via `@solana/spl-token` → `@raydium-io/raydium-sdk-v2` alpha, plus deprecated-`uuid` transitives. All are accepted risk decisions with technical rationale in `docs/SECURITY_FINDINGS.md` — fixing them requires replacing the Raydium SDK, which is out of scope (R8).
17. **Single-instance in-memory rate limiting / quotas / nonces.** On multi-instance serverless deployments, per-wallet quotas and rate limits are per-instance and not consistent across instances (SEC-25, accepted).
18. **No database by design** (ADR-001): user preferences do not sync across devices; no durable user history; revocation relies on short-lived signed credentials.
19. **Explorer links now go through `src/lib/explorer.ts`** with the correct `?cluster=devnet` parameter (SEC-14 fixed in Prompt 02). Manual solscan/explorer URLs are no longer constructed outside that helper.
20. **create-token supply is still float-parsed** (SEC-12, partial).
21. **Open minor findings:** localStorage parsed without schema (SEC-18), console.log of transaction data (SEC-19), scan overlap race (SEC-20), notification permission without gesture (SEC-13), CSV export (SEC-11).
22. **`any` usage is high** — ESLint is configured (flat config, `npm run lint` → 0 errors) with `@typescript-eslint/no-explicit-any` as a warning; ~83 warnings remain and are being reduced phase by phase. `no-console` warnings in `lib/log.ts` are intentional (pino-style logger shim).

## Product gaps (planned, not present)

Smart money tracking, alerts/webhooks, portfolio snapshot, market overview — all exist only as MCP catalogue stubs. No notifications beyond browser gem alerts. No mobile app.
