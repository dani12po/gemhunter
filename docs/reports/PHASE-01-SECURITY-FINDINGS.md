# PHASE 01 — Security Findings

Format: ID · Severity · Judul. Repro mengacu ke file:baris (nomor baris dari repo pada saat audit). Fase ini audit-only — tidak ada remediasi yang diterapkan.

## CRITICAL

### SEC-01 · CRITICAL · Burn LP membakar token apa pun di wallet (fund loss)

- **File**: `src/app/burn-liquidity/page.tsx:196-200` (`isLPToken` return `true` untuk semua mint), `:268` (`burnRawAmount = Math.floor(burnAmount * 10**6)`), `:118-203` (`createMockLPToken` di production UI).
- **Dampak**: Setiap SPL token milik user ditampilkan sebagai "LP position". User yang memakai halaman ini akan menandatangani `createBurnInstruction` atas token asli mereka, dengan jumlah salah (asumsi decimals 6). Token terbakar permanen. Ditambah tombol "Create Mock LP Token (Testing)" yang mengeluarkan biaya SOL di jaringan aktif.
- **Repro**: Connect wallet → `/burn-liquidity` → Scan → setiap token (termasuk USDC, RAY, dll.) muncul sebagai posisi LP → pilih → burn.
- **Remediasi**: matikan route; tulis ulang deteksi LP (mint authority owner == program AMM / daftar LP mint resmi per DEX); pakai decimals asli LP mint dari `getMint`; hapus semua kode testing.
- **Status retest**: OPEN.

### SEC-02 · CRITICAL · lockLpTokens mengirim LP ke PDA tanpa program (fund lock permanen)

- **File**: `src/lib/dex/raydium.ts:345-415` (`PublicKey.findProgramAddressSync(..., SystemProgram.programId)`); dipanggil dari `src/app/liquidity/page.tsx` (alur "Lock Liquidity", `lockMonths > 0`).
- **Dampak**: LP token ditransfer ke escrow ATA milik PDA yang derive dengan program id SystemProgram. Tidak ada program on-chain yang bisa tanda tangan untuk PDA itu, sehingga token tidak bisa dipindahkan kembali — dana terkunci selamanya (bukan "lock" tapi black hole). Komentar kode sendiri menulis "Replace with actual lock program ID if deployed".
- **Repro (devnet)**: `/liquidity` → add liquidity → set lock months > 0 → LP hilang dari wallet, tidak ada instruksi unlock.
- **Remediasi**: hapus fitur/UI lock sampai ada integrasi lock program nyata (mis. program lock yang sudah ter-audit).
- **Status retest**: OPEN.

## HIGH

### SEC-03 · HIGH · Decimals token TO hardcode 6 pada swap

- **File**: `src/components/swap/SwapUI.tsx` (`initialTo` `decimals: 6` untuk token scanner), `TokenSelectorModal.tsx` (`decimals: 6` fallback), fallback generic `decimals: 6`.
- **Dampak**: untuk token decimals ≠ 6 (mayoritas meme token 9/5/0), jumlah keluaran dan rate yang ditampilkan salah orde magnitudo; user mengeksekusi swap berdasarkan ekspektasi angka yang salah (minimum received benar di chain, tapi UI menipu).

### SEC-04 · HIGH · `/api/upload` tanpa auth, validasi, timeout, rate limit

- **File**: `src/app/api/upload/route.ts`.
- **Dampak**: siapa pun (bot termasuk) bisa mem-pin file arbitrer memakai kuota Pinata pemilik deployment; tidak ada cek MIME/size di server (client 500 kB saja); fetch ke Pinata tanpa AbortController; data user (name/symbol/description) langsung dipakai tanpa sanitasi (hanya jadi JSON metadata — aman-JSON, tapi nama file `name-logo-{ts}` tidak divalidasi).
- **Remediasi**: validasi MIME allowlist image, size cap, timeout, secret header / turnstile, rate limit per IP.

### SEC-05 · HIGH · Jupiter API key terekspos di client bundle

- **File**: `.env.local.example` (`NEXT_PUBLIC_JUPITER_API_KEY`), `SwapUI.tsx` (`process.env.NEXT_PUBLIC_JUPITER_API_KEY`).
- **Dampak**: key berbayar/ber-rate-limit-tinggi bisa diekstrak siapa pun dari JS bundle dan dipakai (biaya/quota drain).
- **Remediasi**: proxy quote/swap lewat API route server-side dengan key di env server.

### SEC-06 · HIGH · 134 dependency vulnerabilities (4 critical)

- **Sumber**: `npm audit` dari lockfile (critical: `next`, `cross-spawn`, `protobufjs`, `shell-quote`; high: `ws`, `axios`, `follow-redirects`, `zod`, `lodash`, `nanoid`, dsb).
- **Catatan**: mayoritas berasal dari rantai transitive `@solana/wallet-adapter-wallets` (Trezor/WalletConnect/Stellar/Reown). Bukan semua path dieksekusi di runtime client, tapi attack surface supply-chain besar. `@stellar/stellar-sdk@14.2.0` bahkan mem-break `npm install` di Windows (postinstall `yarn setup || true`).
- **Remediasi**: prune `wallet-adapter-wallets` (hanya perlu Phantom/Solflare), npm `overrides`, update `next` 14.x terbaru.

### SEC-07 · HIGH · Default mainnet bila `NEXT_PUBLIC_NETWORK` kosong + RPC public unverifiable

- **File**: `src/components/shared/SolanaProvider.tsx` (`DEFAULT_NETWORK = ... || WalletAdapterNetwork.Mainnet`; `MAINNET_RPC` fallback `solana-mainnet.rpc.extrnode.com`).
- **Dampak**: deployment tanpa env berjalan di mainnet dengan RPC publik tanpa SLA (risiko transaksi gagal/ditunda), dan semua fitur berbayar aktif di mainnet by default. `.env.local.example` dan README menyatakan default devnet — tidak konsisten.
- **Remediasi**: default devnet; mainnet opt-in dengan banner konfirmasi eksplisit.

## MEDIUM

### SEC-08 · MEDIUM · Rate-limit exposure scanner (DoS-self / ban IP)

- `useScanner`: fetch pairs per profil (batch 10) + 2 RPC risk per token, setiap 15 s, tanpa cache, tanpa backoff 429. Kombinasi DexScreener + public RPC berpotensi throttled, dan gagal fetch ditelan (silent null) sehingga data tampak "berkurang" tanpa error.

### SEC-09 · MEDIUM · Client-side secrets exposure (non-key)

- `NEXT_PUBLIC_PLATFORM_FEE_WALLET`, RPC URL, semuanya memang public; tapi tidak ada nilai `NEXT_PUBLIC_` yang seharusnya rahasia — OK. Pinata key benar-benar server-side. Tidak ditemukan secret di repo. **Lolos** — dicatat untuk kepastian.

### SEC-10 · MEDIUM · `escHtml` tidak berfungsi (XSS siap pakai bila dipakai)

- `src/lib/format.ts:30-33`: replace `&`→`&` (identity), `<`→`<`, `>`→`>`, `"`→`"` — tidak meng-escape apa pun. Saat ini tidak dipakai (untung), tapi utilitas jebakan untuk masa depan. Token name/symbol dari DexScreener adalah untrusted input yang dirender — saat ini via React text node (aman), tapi `imageUrl` dirender ke `<img src>` (SSRF/redirect tidak relevan di img, tapi URL `javascript:` di src tidak dieksekusi — aman-efek).

### SEC-11 · MEDIUM · CSV injection

- `exportCSV` tidak meng-escape field; nama token seperti `=WEBSERVICE(...)` akan dieksekusi Excel/Sheets saat file dibuka.

### SEC-12 · MEDIUM · Floating point untuk money math di 3 titik

- burn LP (`uiAmount` float × 1e6), create-token supply (`parseFloat` → `Math.round` → BigInt; input 1e15+ kehilangan presisi), SwapUI `toRaw` `parseFloat` (input >2^53/10^decimals presisi hilang). `liquidity/page` & `raydium.ts` sudah benar (decimal.js).

### SEC-13 · MEDIUM · Notification permission dipanggil tanpa user gesture

- `useScanner` useEffect mount → `Notification.requestPermission()` — diblokir browser modern; perilaku fitur notifikasi tidak terjamin (PARTIAL).

### SEC-14 · MEDIUM · Solscan link tanpa cluster param

- SwapUI & create-token membangun link explorer selalu mainnet; di devnet user diarahkan ke transaksi yang tidak ada (confusion, bukan fund loss, tapi menyesatkan debugging).

### SEC-15 · MEDIUM · Tidak ada CSP/HSTS

- `vercel.json` hanya nosniff/DENY/referrer/permissions. Tanpa Content-Security-Policy, tanpa HSTS.

### SEC-16 · MEDIUM · Upload logo: file type tak divalidasi server-side (kombinasi SEC-04) & `alert()` dipakai untuk semua error UX

- Error ditangani via `alert()` di create-token/burn (blocking UX, tidak loggable).

## LOW

### SEC-17 · LOW · Hardcoded platform fee wallet di 2 tempat

- `constants.ts` (`GFK2...`) dan `create-token/page.tsx` (`PLATFORM_FEE_RECEIVER` duplikat literal). Fork/deployment lain tidak menerima fee dan tetap membayar ke wallet asal — kebijakan perlu diputuskan.

### SEC-18 · LOW · localStorage trust

- `scanner_filter`/`scanner_persisted_tokens` diparse tanpa schema validation (di-load ke state yang dipakai render; field hilang → NaN render, bukan RCE).

### SEC-19 · LOW · `console.log` transaksi & data token di production client

- Log noise + potensi kebocoran data perilaku user ke console (bukan secret).

### SEC-20 · LOW · Race: scan overlap

- Interval 15 s bisa memulai scan baru sebelum lama selesai (tidak ada in-flight guard) → duplikat fetch & notifikasi ganda.

## Positif (layak dipertahankan)

- Signing 100% via wallet adapter; tidak ada penanganan private key/seed.
- Pinata key server-side; .gitignore benar mengecualikan env.
- `useWalletNetwork` pakai genesis hash (bukan simbol) — sesuai aturan chain ID ketat.
- `vercel.json` sudah memasang nosniff/X-Frame-Options DENY.
- Raydium create/add/remove memakai program id resmi per network + konfirmasi transaksi + error handler terperinci.
