# GEM HUNTER — Solana Token Intelligence & Trading

GEM HUNTER adalah aplikasi web (Next.js 15, App Router, TypeScript) untuk menemukan, menganalisis, dan menukar token di jaringan **Solana**: scanner token baru real-time, analisis risiko on-chain, swap via Jupiter, manajemen liquidity pool (Raydium CPMM), dan pembuatan SPL token.

> **Status:** project internal/beta — subscription program masih MOCK; dependency audit: **0 critical, 4 high, 23 moderate** (keputusan risiko tertulis di [Security Findings](docs/SECURITY_FINDINGS.md); lihat [Known Limitations](docs/KNOWN_LIMITATIONS.md)). Lint & format terkonfigurasi (`npm run check`). Network default: **devnet**.

---

## Fitur & Status

| Fitur                                                           | Status           | Catatan                                             |
| --------------------------------------------------------------- | ---------------- | --------------------------------------------------- |
| Token Scanner (DexScreener, 15 detik interval)                  | **implemented**  | Latest profiles + boosted tokens                    |
| Opportunity score (0-100) + risk score terpisah                 | **implemented**  | `src/lib/scoring.ts`                                |
| Analisis risiko on-chain (mint/freeze authority, top-10 holder) | **implemented**  | Solana only                                         |
| Swap via Jupiter (quote + unsigned swap tx)                     | **implemented**  | Server proxy `/api/jupiter/*`, fee 50 bps           |
| Add/Remove Liquidity (Raydium CPMM)                             | **implemented**  | Devnet & mainnet                                    |
| Create SPL Token + upload logo (Pinata/IPFS)                    | **implemented**  | Butuh PINATA keys                                   |
| Burn LP (Raydium CPMM only)                                     | **implemented**  | Restricted, ada guard                               |
| AI Research (self-hosted Ollama + offline fallback)             | **experimental** | Evidence masih placeholder                          |
| MCP gateway untuk AI agent (14 tools aktif)                     | **implemented**  | HMAC proof auth, per-plan quota                     |
| Subscription (Free/Starter/Pro/Elite)                           | **mock**         | Program on-chain belum di-deploy; semua user = free |
| EVM chains (Ethereum, BSC, Base, Arbitrum, Polygon, Avalanche)  | **planned**      | Adapter stub, semua method throw                    |
| Sui, TON                                                        | **planned**      | Registry entry saja                                 |
| Bridge / cross-chain swap                                       | **unsupported**  | Tool stub, selalu `NOT_SUPPORTED`                   |
| Smart money tracking, alerts, portfolio snapshot                | **planned**      | MCP tool stubs                                      |

Detail per modul: [docs/SCANNER.md](docs/SCANNER.md), [docs/SECURITY_ENGINE.md](docs/SECURITY_ENGINE.md), [docs/TRADING.md](docs/TRADING.md), [docs/SUBSCRIPTION.md](docs/SUBSCRIPTION.md), [docs/MCP_SETUP.md](docs/MCP_SETUP.md).

## Supported Chains

| Chain                                                   | Status                      |
| ------------------------------------------------------- | --------------------------- |
| Solana (mainnet-beta + devnet)                          | **active**                  |
| Ethereum, BNB Chain, Base, Arbitrum, Polygon, Avalanche | planned (stub)              |
| Sui, TON                                                | planned (belum ada adapter) |

Lihat [docs/CHAIN_SUPPORT.md](docs/CHAIN_SUPPORT.md) untuk capability matrix lengkap.

## Quick Start

```bash
git clone <repo-url> && cd gemhunter
npm install
cp .env.local.example .env.local   # Windows: copy .env.local.example .env.local
# edit .env.local bila perlu (default: devnet, RPC publik)
npm run dev
```

Buka http://localhost:3000. Prasyarat: Node.js 18+, npm, wallet Phantom/Solflare. Detail: [docs/INSTALLATION.md](docs/INSTALLATION.md).

Verifikasi yang sudah dijalankan di repo ini: `tsc --noEmit` PASS, `npx vitest run` 97/97 PASS, `npm run build` PASS.

## Screenshots

<!-- TODO: tambahkan screenshot -->

| Scanner       | Swap          |
| ------------- | ------------- |
| _placeholder_ | _placeholder_ |

| Liquidity     | AI Research   |
| ------------- | ------------- |
| _placeholder_ | _placeholder_ |

## Platform Fee

Setiap swap dikenakan platform fee **0.5% (50 bps)**, dikirim ke fee wallet via Jupiter fee account. Konstanta di `src/lib/constants.ts` (`PLATFORM_FEE_BPS = 50`). Wallet fee harus terdaftar di [station.jup.ag](https://station.jup.ag) sebagai referral account agar fee aktif.

## Documentation

| Dokumen                                                | Isi                                       |
| ------------------------------------------------------ | ----------------------------------------- |
| [docs/INSTALLATION.md](docs/INSTALLATION.md)           | Setup, build, test                        |
| [docs/CONFIGURATION.md](docs/CONFIGURATION.md)         | Semua environment variables               |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)               | Vercel, Ollama, RPC, monitoring, rollback |
| [docs/API_REFERENCE.md](docs/API_REFERENCE.md)         | Semua API endpoint                        |
| [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) | Daftar jujur keterbatasan                 |
| [docs/CHANGELOG.md](docs/CHANGELOG.md)                 | Riwayat perubahan fase 01-09              |

## Tech Stack

Next.js 14 (App Router) · TypeScript 5 · @solana/wallet-adapter (Phantom, Solflare) · Jupiter Aggregator API v1 (server proxy) · Raydium SDK v2 CPMM · DexScreener API · Vitest.

## Disclaimer

**Bukan nasihat keuangan.** GEM HUNTER adalah alat analisis data, bukan rekomendasi investasi. Skor dan analisis AI dihasilkan otomatis dan bisa salah. Crypto trading berisiko tinggi, termasuk kehilangan seluruh modal. Selalu DYOR.

## License

MIT
