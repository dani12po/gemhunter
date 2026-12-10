# GEM HUNTER — Solana Token Intelligence

GEM HUNTER is a Next.js 15 web application for discovering, analysing, and monitoring Solana tokens: a real-time scanner, on-chain risk analysis, candlestick charts, a Bloomberg-style terminal workspace, free trial for premium features, and AI-grounded research.

> **Status:** Public Beta (Solana) — 841/841 tests pass; build PASS; tsc 0; lint 0 errors.  
> Subscription program is **MOCK** — all users are Free. Paid plans show "Payments not live."  
> Run `npm run dev` to see the app live. See [Known Limitations](docs/KNOWN_LIMITATIONS.md).

---

## What's new in the Upgrade Pack (P01–P08)

Starting from the Evolution Pack (Phase 10, 427 tests), the upgrade pack added:

| Feature | Prompt |
|---------|--------|
| Animated canvas hero background, reduced-motion fallback | P03 |
| Framer Motion page transitions and micro-interactions | P02 |
| GeckoTerminal OHLCV adapter + candlestick charts (lightweight-charts) | P04 |
| 7-tab token detail page (Overview, Chart, Liquidity, Holders, Trades, Risk, AI) | P04 |
| Bloomberg-style terminal workspace with 9 panels, presets, Ctrl+K CommandBar | P05 |
| Scroll storytelling product preview on landing | P03 |
| Server-enforced free trial engine (2 uses per premium feature per visitor) | P06 |
| `TrialGate` component with blur overlay and locked state | P06 |
| Real evidence grounding in `/api/ai/analyze` (live DexScreener data) | P07 |
| Token report builder with 7 tabs and print/PDF support | P07 |
| Durable counter store + visitor HMAC cookie | P01 |
| CSP nonce middleware with `CSP_ENFORCE` flag | P01 |
| `top10HolderPercent` precision fix (basis-points arithmetic) | P01 |

Test count: 705 (start) → 841 (after P08).

---

## Fitur & Status

| Feature | Status | Notes |
|---------|--------|-------|
| Token Scanner (DexScreener, 15s interval) | **active** | No wallet required |
| Opportunity score (0–100) + risk score | **active** | `src/lib/scoring.ts` |
| On-chain risk analysis (mint/freeze, holder concentration) | **active** | Solana only |
| OHLCV candlestick charts (GeckoTerminal) | **active** | 7-tab token page |
| Terminal workspace (9 panels, presets, Ctrl+K) | **active** | Layout persists in localStorage |
| Free trial: 2 uses per premium feature | **active** | Server-enforced HMAC cookie |
| AI Research (Ollama + deterministic fallback) | **experimental** | Requires self-hosted Ollama; fallback always available |
| MCP gateway for AI agents (14 tools) | **active** | HMAC proof auth, per-plan quota |
| Swap via Jupiter (quote + unsigned tx) | **active** | Server proxy `/api/jupiter/*`, fee 50 bps |
| Add/Remove Liquidity (Raydium CPMM) | **active** | Devnet & mainnet |
| Create SPL Token + upload logo (Pinata/IPFS) | **active** | Requires PINATA keys |
| Burn LP (Raydium CPMM only) | **active** | Restricted — guard enforced |
| Subscription (Free/Intro/Pro/Premium) | **mock** | On-chain program not deployed; all users = Free |
| EVM chains (Ethereum, BNB, Base, Arbitrum, Polygon, Avalanche) | **planned** | Adapter stub — all methods throw |
| Sui, TON | **planned** | Registry entry only |
| Bridge / cross-chain swap | **unsupported** | Tool stub — always `NOT_SUPPORTED` |
| Smart money tracking, 24/7 alerts, portfolio snapshot | **planned** | MCP catalogue stubs |

---

## Supported Chains

| Chain | Status |
|-------|--------|
| Solana (mainnet-beta + devnet) | **active** |
| Ethereum, BNB Chain, Base, Arbitrum, Polygon, Avalanche | planned (stub — methods throw) |
| Sui, TON | planned (no adapter) |

See [docs/CHAIN_SUPPORT_MATRIX.md](docs/CHAIN_SUPPORT_MATRIX.md). No EVM chain is active.

---

## Quick Start

```bash
git clone <repo-url> && cd gemhunter
npm ci
cp .env.local.example .env.local   # Windows: copy .env.local.example .env.local
# Edit .env.local if needed (default: devnet, public RPC)
npm run dev
```

Open http://localhost:3000. Node.js 18+ required. Wallet (Phantom/Solflare) needed for swap/liquidity features; scanner and token detail work without a wallet.

**Verified on this branch:** `tsc --noEmit` PASS, `npx vitest run` **841/841** PASS, `npm run build` PASS, `scan-secrets.mjs` PASS, `check-no-raw-hex.mjs` PASS, `check-contrast.mjs` PASS.

---

## Screenshots

> Run `npm run dev` to see the app live. No static screenshots — the app is best seen running.

| Feature | URL |
|---------|-----|
| Landing page with animated hero | http://localhost:3000/ |
| Token Scanner | http://localhost:3000/app/scanner |
| Token Detail (7 tabs) | http://localhost:3000/app/token/EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v |
| Terminal Workspace | http://localhost:3000/app/terminal |
| Subscription | http://localhost:3000/app/subscription |

---

## Upgrade Pack Status (P01–P08)

| Prompt | Status | Tests after | Report |
|--------|--------|-------------|--------|
| P01 — Repo Hygiene & Durable Counters | ✅ DONE | 724 | [P01-REPORT.md](docs/upgrade-pack-reports/P01-REPORT.md) |
| P02 — Motion System & Design Tokens | ✅ DONE | 739 | [P02-REPORT.md](docs/upgrade-pack-reports/P02-REPORT.md) |
| P04 — GeckoTerminal & Charts | ✅ DONE | 767 | [P04-REPORT.md](docs/upgrade-pack-reports/P04-REPORT.md) |
| P03 — Hero Canvas & Scroll Storytelling | ✅ DONE | 786 | [P03-REPORT.md](docs/upgrade-pack-reports/P03-REPORT.md) |
| P05 — Terminal Workspace | ✅ DONE | 806 | [P05-REPORT.md](docs/upgrade-pack-reports/P05-REPORT.md) |
| P06 — Trial Engine & Feature Registry | ✅ DONE | 820 | [P06-REPORT.md](docs/upgrade-pack-reports/P06-REPORT.md) |
| P07 — Token Report, AI Grounding & UX Pass | ✅ DONE | 841 | [P07-REPORT.md](docs/upgrade-pack-reports/P07-REPORT.md) |
| P08 — QA, Release Gate & Documentation | ✅ DONE | 841 | [P08-REPORT.md](docs/upgrade-pack-reports/P08-REPORT.md) |

Full summary: [UPGRADE-PACK-REPORT.md](docs/upgrade-pack-reports/UPGRADE-PACK-REPORT.md)  
Final verdict: [FINAL_VERDICT.md](docs/upgrade-pack-reports/FINAL_VERDICT.md)

---

## Platform Fee

Every swap carries a **0.5% (50 bps)** platform fee sent to the fee wallet via Jupiter fee account. Constant in `src/lib/constants.ts` (`PLATFORM_FEE_BPS = 50`). Fee wallet must be registered at [station.jup.ag](https://station.jup.ag) as a referral account for fees to activate.

---

## Documentation

| Document | Contents |
|----------|----------|
| [docs/INSTALLATION.md](docs/INSTALLATION.md) | Setup, build, test |
| [docs/CONFIGURATION.md](docs/CONFIGURATION.md) | All environment variables |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Vercel, Ollama, RPC, monitoring, rollback |
| [docs/API_REFERENCE.md](docs/API_REFERENCE.md) | All API endpoints |
| [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) | Honest inventory of limitations |
| [docs/SMOKE_TEST.md](docs/SMOKE_TEST.md) | 12-step manual smoke test |
| [docs/PRICING_AND_FEATURES.md](docs/PRICING_AND_FEATURES.md) | Plan names, feature matrix, trial engine |
| [docs/CHAIN_SUPPORT_MATRIX.md](docs/CHAIN_SUPPORT_MATRIX.md) | Per-chain capability matrix |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | Full history: original phases + upgrade pack |
| [docs/upgrade-pack-reports/FINAL_VERDICT.md](docs/upgrade-pack-reports/FINAL_VERDICT.md) | Release verdict and blockers |

---

## Tech Stack

Next.js 15.5.29 (App Router) · TypeScript 5 · Framer Motion · lightweight-charts · @solana/wallet-adapter · Jupiter Aggregator API v1 · Raydium SDK v2 CPMM · DexScreener API · GeckoTerminal API · React Query · Vitest 841 tests · ESLint (0 errors).

---

## Disclaimer

**Not financial advice.** GEM HUNTER is a data analysis tool, not an investment recommendation. Scores and AI analysis are generated automatically and can be wrong. Crypto trading carries high risk, including total loss of capital. Always DYOR.

---

## License

UNLICENSED (see package.json). Solana-first; evolving toward Universal Multi-Chain Crypto Intelligence Platform.
