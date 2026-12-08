# PHASE 01 — Full Repository Audit (Solana Gem Hunter)

Tanggal: dihasilkan oleh agen audit, fase AUDIT saja (tidak ada kode aplikasi yang diubah).
Cakupan: seluruh repo `d:\gemhunter` kecuali `node_modules`, `.next`, prompt pack.

## 1. Ringkasan eksekutif

- Aplikasi Next.js 14 (App Router) + TypeScript, client-side penuh untuk scanner/swap/liquidity/create-token, dengan satu API route server (`/api/upload` untuk Pinata).
- `npx tsc --noEmit`: **PASS (0 error)** — dijalankan sebagai `node node_modules/typescript/bin/tsc --noEmit`, exit 0.
- `npm run build`: **PASS** — 9 route statis + 1 API route, first-load JS 87,7 kB shared (halaman `/liquidity` 388 kB).
- `npm run lint`: **GAGAL/BLOCKED di environment** — ESLint tidak ada di devDependencies, tidak ada `.eslintrc*`, dan `next lint` menunggu input interaktif (hang, dibatalkan setelah 600 s). Dilaporkan apa adanya.
- `npm audit` (dari package-lock.json): **4 critical, 41 high, 75 moderate, 14 low (total 134)**.
- Tidak ada test sama sekali (tidak ada runner, tidak ada file test, tidak ada CI).
- Ditemukan **satu temuan berpotensi kehilangan dana tingkat CRITICAL** (halaman Burn LP membakar token apa pun) dan satu temuan CRITICAL lain (lock LP ke PDA tanpa program, dana tidak bisa diambil kembali). Lihat `PHASE-01-SECURITY-FINDINGS.md`.

## 2. Inventarisasi

### 2.1 Konfigurasi & build

| File                 | Isi                                                                                                          | Catatan                                                                                                                                                                                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`       | name `solana-gem-hunter`, v1.0.0, `type: commonjs`                                                           | script: dev/build/start/lint (next lint). Deps utama: web3.js 1.98, wallet-adapter react 0.15, spl-token 0.4, raydium-sdk-v2 0.2.45-alpha, umi/metaplex, @pinata/sdk 2.1, decimal.js, next ^14.2.35, react 18.3. DevDeps: typescript 5.9, tailwind 3.3, postcss, autoprefixer, pino-pretty (tidak terpakai), @types. |
| `package-lock.json`  | lockfileVersion 3, 1203 paket saat `npm ci`                                                                  | Banyak transitive berat via `@solana/wallet-adapter-wallets` (trezor, walletconnect, reown, stellar)                                                                                                                                                                                                                 |
| `next.config.js`     | `reactStrictMode: true` saja                                                                                 | Tanpa header tambahan, tanpa image config, tanpa transpilePackages                                                                                                                                                                                                                                                   |
| `tsconfig.json`      | strict, paths `@/*` (tapi path alias `@/` tidak dipakai di source, semua import relatif)                     | OK                                                                                                                                                                                                                                                                                                                   |
| `tailwind.config.js` | theme colors: background #0a0a0f, surface #0f0d1a, card #1a1625, solana.purple #9945ff, solana.green #14f195 | **Konflik**: palet Tailwind ini hampir tidak dipakai; UI nyata memakai inline-style tema amber/abu (#f5a623, #1a1a1a). Hanya ErrorBoundary yang pakai #9945ff.                                                                                                                                                       |
| `postcss.config.js`  | tailwind + autoprefixer                                                                                      | OK                                                                                                                                                                                                                                                                                                                   |
| `vercel.json`        | headers nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy                                   | Tidak ada CSP, tidak ada HSTS                                                                                                                                                                                                                                                                                        |
| `.env.local.example` | NEXT_PUBLIC_NETWORK (devnet), RPC URL, JUPITER key, PLATFORM_FEE_WALLET, PINATA_API_KEY/SECRET               | PINATA server-side (benar), sisanya NEXT_PUBLIC                                                                                                                                                                                                                                                                      |
| `.gitignore`         | standar, .env.local diabaikan                                                                                | OK                                                                                                                                                                                                                                                                                                                   |

### 2.2 Struktur `src/`

```
src/app/
  layout.tsx, page.tsx (→ dashboard/scanner), globals.css
  api/upload/route.ts            (Pinata logo+metadata upload)
  dashboard/scanner/page.tsx     (komposer scanner)
  create-token/page.tsx          (527 baris, SPL mint + Metaplex + fee)
  liquidity/page.tsx             (1511 baris, Raydium CPMM add/remove + lock)
  burn-liquidity/page.tsx        (655 baris, burn LP — bermasalah)
src/components/
  layout/Header.tsx              (nav fixed + wallet button + network badge)
  scanner/TokenScanner.tsx (431), TokenCard.tsx, TokenSkeleton.tsx
  shared/SolanaProvider.tsx, ErrorBoundary.tsx
  swap/SwapUI.tsx (25 kB), SwapModal.tsx, TokenSelectorModal.tsx
src/hooks/useScanner.ts (496), useWalletNetwork.ts (genesis-hash detector)
src/lib/ constants.ts, format.ts, scoring.ts, types.ts
       scanner/riskAnalyzer.ts
       dex/ index.ts, types.ts, raydium.ts (CPMM adapter + lockLpTokens)
```

### 2.3 Wallet connection & signing

- Provider: `ConnectionProvider` (commitment `confirmed`) + `WalletProvider` (Phantom, Solflare) + autoConnect.
- Network: `NEXT_PUBLIC_NETWORK` (default **Mainnet** jika env kosong) — tidak konsisten dengan `.env.local.example` (devnet) dan README ("default devnet").
- RPC fallback mainnet: `https://solana-mainnet.rpc.extrnode.com` (public, tanpa SLA, tidak diverifikasi statusnya).
- Signing selalu via wallet adapter (`sendTransaction`/`signTransaction`) — tidak ada penanganan seed phrase/private key. Bagus.
- `useWalletNetwork` mendeteksi network via genesis hash (mainnet/devnet/testnet ID benar).

### 2.4 Ingestion & scoring

- Sumber data: DexScreener — `token-profiles/latest/v1`, `token-boosts/latest/v1`, `latest/dex/tokens/{ca}`, `latest/dex/search?q=`.
- Konstanta `API_PUMPFUN_GRADUATED` **duplikat URL** dengan `API_LATEST_PROFILES` — "pump.fun graduated" sebenarnya source yang sama (fitur ilusi).
- Scan loop 15 detik; setiap profil → 1 request pairs + risk RPC (getMint + getTokenLargestAccounts) per token. Potensi ratusan request/menit → paparan rate limit besar. Tidak ada cache response, tidak ada backoff, tidak ada circuit breaker.
- Scoring 0-100 (`hitungSkor`): vol/liq ratio 25, momentum 30, umur 25, txn 10, mcap 10, bonus buy pressure/boosted/vol5m. `hitungGemScore` label ULTRA GEM/GEM/POTENTIAL/WATCH/NORMAL. Red flag detector pakai snapshot prev.
- `riskAnalyzer`: cek mint/freeze authority on-chain + top-10 holder estimasi dari token largest accounts. `top10HolderPercent` dihitung `BigInt*100n/supply` **integer division** (presisi hilang, dibulatkan ke bawah; 99 → 99; 0.5 → 0).
- Persistensi: localStorage (`scanner_filter`, `scanner_persisted_tokens` max 200) — parse error ditelan diam-diam.

### 2.5 Swap (Jupiter)

- Endpoint: `https://api.jup.ag/swap/v1/quote` + `/swap` (v6-style "swap/v1"). API key opsional via `NEXT_PUBLIC_JUPITER_API_KEY` (ter-ekspos ke client bundle — key bisa dicuri dari browser).
- Platform fee 50 bps ke wallet hardcode `GFK2JGbzQ8b3jusvNdSwbfdsuQEBP9KawPj6VwcLyyEx`, `platformFeeBps` dikirim di quote dan `feeAccount` di swap body.
- Quote debounce 600 ms, auto refresh 30 s + countdown. Slippage auto/0.1/0.5/1/custom.
- **Bug**: token TO dari scanner memakai `decimals: 6` hardcode; token custom via modal juga default 6 → output/rate bisa salah orde magnitudo untuk token dengan decimals ≠ 6.
- `Buffer.from` dipakai di client (`SwapUI.executeSwap`) — bergantung polyfill; build lolos, runtime browser tanpa polyfill berisiko (unverified).
- Riwayat tx hanya state React (hilang saat refresh), link Solscan selalu mainnet (tanpa `?cluster=devnet`).

### 2.6 Liquidity (Raydium CPMM)

- `lib/dex/raydium.ts`: createPool / addLiquidity / removeLiquidity via SDK v2, fee config index 0/1/2 (0.25%/0.05%/0.01%), sorting mint, program id devnet/mainnet benar, compute budget 400k–1M CU.
- `findPool`: derive PDA per fee-config × mint-order, decode `CpmmPoolInfoLayout`, baca vault balance.
- Deteksi posisi LP: scan token accounts → cek mint authority owner == CPMM program. Bagus, off-chain read-only.
- **lockLpTokens**: transfer LP ke escrow ATA milik PDA yang didefinisikan dengan program id `SystemProgram.programId` — tidak ada program yang bisa jadi signer → LP **tidak akan pernah bisa ditarik**. Kode mengirim dana pengguna ke black hole (jika fitur lock dipakai). Lihat SECURITY-03.
- Halaman 1511 baris; network switch otomatis mengikuti genesis hash wallet; guard saldo; handleTxError cukup lengkap (0x1, 0x11, 0x1771, blockhash, 403, rate limit).

### 2.7 Create Token

- Buat mint (rent-exempt), init mint, ATA, mintTo supply (raw supply via `BigInt(Math.round(parseFloat)) * 10^decimals` — float untuk supply besar berisiko presisi), Metaplex metadata V3 (umi noop signer + `toWeb3JsInstruction`), revoke freeze/mint opsional, transfer platform fee (0,1–0,16 SOL dinamis) ke wallet hardcode yang sama dengan fee swap.
- Logo: upload via `/api/upload` (Pinata) — server-side key. OK secret-wise.
- UI "Token akan dibuat di Solana Mainnet" hardcode teks, tapi network sebenarnya mengikuti provider (bisa devnet) — teks menyesatkan.

### 2.8 Burn LP

- Halaman terpisah; scan "posisi LP" → `isLPToken()` **return true untuk semua token** (komentar: "untuk testing") → semua token di wallet ditampilkan sebagai LP dan bisa dibakar.
- `burnRawAmount = Math.floor(burnAmount * 1e6)` — decimals LP dianggap 6 (Raydium LP umumnya ≠ 6).
- Ada tombol "Create Mock LP Token (Testing)" yang membuat mint 1000 token di jaringan aktif — kode testing ter-ship ke produksi.
- Lihat SECURITY-01 (CRITICAL).

### 2.9 Upload (Pinata)

- Route server: key dari env (aman), forward file ke Pinata, lalu pin metadata JSON. Gateway `gateway.pinata.cloud`.
- Tidak ada: validasi tipe/size di server (client cek 500 kB saja), auth, rate limit, timeout, pengecekan MIME. Endpoint terbuka untuk siapa pun (quota Pinata bisa dihabiskan pihak ketiga; bisa dipakai mem-pin konten arbitrer).

### 2.10 Tests / CI / docs

- Tidak ada test, tidak ada CI workflow, tidak ada folder tests. README satu-satunya dokumentasi dan mengandung klaim yang tidak akurat (lihat Feature Matrix).

## 3. Audit kualitas kode (ringkasan; detail temuan di SECURITY-FINDINGS)

- **Giant components**: `liquidity/page.tsx` 1511 baris (scan + kalkulator + 2 tab + UI semua inline), `create-token/page.tsx` 527, `burn-liquidity/page.tsx` 655, `TokenScanner.tsx` 431, `SwapUI.tsx` ~600. Semua styling inline `style={{...}}` — duplikasi warna/nilai di mana-mana, dua palet tidak konsisten (Tailwind dark-purple vs inline amber).
- **unsafe `any`**: `PRESETS: Record<string, any>`; `raydium.ts` penuh `any` (feeConfig, result, config); `handleTxError` `anyErr`; `fetchDataToken` profil `any[]`. tsc strict lolos karena eksplisit.
- **Duplicate logic**: `toRaw` didefinisikan 2× (raydium.ts & liquidity page, implementasi sama); daftar token 2× (SwapUI TOKENS & TokenSelectorModal POPULAR_TOKENS); address regex 2×; CPMM_FEE_CONFIGS 2×; skema PoolInfo/UserPoolPosition 2× (lib/dex/types vs page).
- **Race conditions / polling**: scanner interval 15 s tanpa cek overlap scan sebelumnya (scan bisa menumpuk jika lambat); debounce & auto-refresh quote sudah di-cleanup. `useEffect` simpan localStorage tanpa debounce → tulis JSON 200 token setiap perubahan tokens (tiap 15 s).
- **Missing timeout**: fetch Pinata di `/api/upload` tanpa AbortController; fetch Jupiter quote/swap tanpa timeout (hanging request membiarkan spinner); fetch token meta modal tanpa timeout.
- **Floating point money math**: burn page `uiAmount` (float) → kalikan 1e6; create-token supply via `parseFloat`→`Math.round`→BigInt; SwapUI `toRaw` `parseFloat`→`Math.floor` (OK-ish, tapi untuk nilai besar >2^53 presisi hilang). Sisi raydium.ts sudah pakai decimal.js (benar).
- **Konsistensi bahasa**: campur Indonesia/Inggris di UI dan log; istilah chain (`network: 'devnet'|'mainnet'` vs `WalletAdapterNetwork.Mainnet` vs `NEXT_PUBLIC_NETWORK='mainnet-beta'`) — tiga representasi berbeda.
- **Logging**: `console.log` banyak (termasuk data transaksi) — tidak ada logger terstruktur; `pino-pretty` di devDeps tidak terpakai.
- **Dead code**: `API_PUMPFUN_GRADUATED` duplikat; `BURN_LIQUID_CONFIG.SUPPORTED_DEXES` menyebut DEX yang tidak ada adapternya; `COLORS` di constants tidak dipakai; `escHtml` rusak & tidak dipakai; `lockInfo`/`lockMonths` UI partial.

## 4. Audit biaya & provider

| Provider                                                                | Dipakai untuk                  | Tier/pembiayaan                                                                                                     | Batas (dapat diverifikasi?)                                 | Status                                                                          |
| ----------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------- |
| DexScreener API                                                         | scanner, token meta, CA search | Gratis (unauthenticated), rate limit publik ~300 req/min per IP (klaim umum, **unverified** — perlu cek docs resmi) | 1 scan cycle bisa 50–150 req tiap 15 s → **melewati batas** | WORKING, risiko 429 tinggi                                                      |
| Jupiter Swap API (`api.jup.ag/swap/v1`)                                 | quote + swap                   | Free tier tanpa key; key berbayar/portal (LaserStream) — harga **unverified**                                       | Tanpa key rate limit ketat (nilai pasti unverified)         | WORKING (unverified quota)                                                      |
| `tokens.jup.ag`                                                         | meta token by mint             | Gratis publik                                                                                                       | unverified                                                  | PARTIAL — endpoint `token/{mint}` perlu diverifikasi; fallback decimals 6 salah |
| Solana RPC (`api.devnet.solana.com`, `solana-mainnet.rpc.extrnode.com`) | semua on-chain                 | Gratis                                                                                                              | public RPC tanpa SLA; extrnode status 2026 **unverified**   | PARTIAL risk                                                                    |
| Raydium SDK v2 + API (`raydium.api.getCpmmConfigs`)                     | pool config                    | SDK open-source; API publik gratis (unverified)                                                                     | unverified                                                  | WORKING (mainnet), devnet config availability unverified                        |
| Pinata                                                                  | logo/metadata IPFS             | Free tier terbatas (500 uploads/500 pin unverified nilai)                                                           | unverified                                                  | WORKING bila key terisi                                                         |
| Metaplex/Token Metadata                                                 | on-chain metadata              | on-chain fee saja                                                                                                   | —                                                           | WORKING                                                                         |

Catatan biaya on-chain per aksi: swap (Jupiter fee + priority fee `auto`), createPool CPMM (~2–3 tx, ~0.02–0.1 SOL + CU), create token (rent ~0.0027 SOL/akun + platform fee 0,1–0,16 SOL).

## 5. Verifikasi perintah (nyata, tidak dipalsukan)

| Command                                         | Hasil                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm audit --json` (lockfile)                   | 134 vulnerabilities: 4 critical, 41 high, 75 moderate, 14 low. Critical: `next` (<=16.3.0-preview… versi terkait), `cross-spawn` 7.0.0–7.1.0, `protobufjs` <=7.6.4, `shell-quote` <=1.8.4.                                                                                                                                 |
| `npm ci`                                        | **Gagal** dengan script aktif: `@stellar/stellar-sdk@14.2.0` postinstall `yarn setup \|\| true` exit 1 di Windows (`'true'` tidak dikenal + git error). Berhasil dengan `--ignore-scripts` (1203 paket, 15 menit). Catatan: dengan `--ignore-scripts`, native binding `bigint-buffer` fallback pure JS (build tetap PASS). |
| `node node_modules/typescript/bin/tsc --noEmit` | **exit 0, 0 error**                                                                                                                                                                                                                                                                                                        |
| `npm run lint` (`next lint`)                    | **Timeout/hang** — ESLint tidak terinstal, tidak ada config, CLI menunggu jawaban interaktif. Dibatalkan setelah 600 s.                                                                                                                                                                                                    |
| `npm run build`                                 | **PASS** — 9 pages generated; warning `bigint: Failed to load bindings, pure JS will be used` (efek `--ignore-scripts`); warning chunk `/liquidity` 388 kB                                                                                                                                                                 |

## 6. Blocker & keputusan untuk fase 02

### Blocker keamanan / kehilangan dana (harus diselesaikan sebelum fitur baru)

1. **Burn LP membakar token apa pun** (`isLPToken` selalu true, decimals 6 hardcode, mock-token button di produksi) — CRITICAL.
2. **lockLpTokens mengirim LP ke PDA tanpa program signer** — CRITICAL (fund lock permanen tanpa jalur recovery).
3. **Desimal token TO hardcode 6 di jalur swap scanner/custom token** — HIGH (tampilkan jumlah salah, user bisa swap dengan ekspektasi salah).
4. **`/api/upload` tanpa auth/validasi/rate limit** — HIGH (abuse Pinata key).
5. **JUPITER_API_KEY sebagai NEXT_PUBLIC** — HIGH (key terekspos di bundle).
6. **Default mainnet saat env kosong + RPC public extrnode** — MEDIUM/HIGH (mainnet dengan RPC tak terverifikasi).
7. **134 vulnerabilities (4 critical)** — HIGH (rantai transitive wallet-adapter-wallets; perlu `overrides`/pruning; install bahkan gagal di Windows karena postinstall stellar).

### Keputusan untuk fase 02

1. Hapus/matikan halaman Burn LP & mock token, atau tulis ulang deteksi LP benar (mint authority == pool program) — keputusan: fix vs remove.
2. Hapus `lockLpTokens` atau ganti dengan lock program nyata (contoh: Saber/Everstake-styled escrow) — tanpa program, jangan expose UI lock.
3. Ambil decimals token asli (Jupiter token list API `/tokens` atau `getMint`) untuk semua path swap.
4. Pindahkan Jupiter API key server-side (API route proxy) atau drop key.
5. Tambah auth (secret header/turnstile) + validasi MIME/size + timeout di `/api/upload`.
6. Samakan default network: devnet default, mainnet opt-in + banner konfirmasi.
7. Kurangi tekanan rate-limit scanner (cache per token 60–120 s, batch pool addresses, backoff 429, matikan risk on-chain untuk scan penuh).
8. Definisikan single source of truth untuk token list & CPMM config & address regex (hapus duplikasi).
9. Pasang ESLint config + pre-commit; tulis unit test pertama (scoring, toRaw, format, risk flags) — dasar untuk fase berikutnya.
10. Keputusan produk: palet mana yang jadi identitas (Tailwind purple/green vs inline amber) — UI review merekomendasikan amber + dark sebagai baseline nyata.
