# GEM HUNTER — Laporan Audit (8 Des 2026)

Sumber: `gemhunter_.zip` (Next.js 14 App Router, TypeScript, Tailwind, ±14.300 baris di `src/`).
Metode: **audit statis** — baca kode, konfigurasi, dokumen, hitung metrik. `node_modules` tidak ada dan jaringan sandbox dimatikan, jadi **`tsc`, `vitest`, `next build` TIDAK dijalankan ulang**. Klaim "97/97 test PASS, build PASS" di `docs/FINAL_RELEASE_REPORT.md` dicatat apa adanya, bukan diverifikasi ulang.

Dibaca penuh: layout, home, Header, Sidebar, SolanaProvider, semua API route utama (jupiter, upload, mcp/call, mcp nonce, subscription/verify, ai/inference), `mcp/auth`, `mcp/quota`, `subscription/verifier` (bagian proof), `scoring`, `riskAnalyzer` (legacy), `useScanner` (bagian awal), `SwapUI` (bagian eksekusi), `create-token` (bagian tx), `globals.css`, `tailwind.config.js`, `vercel.json`, `.env.local.example`, `package.json`, dokumen status/limitasi.
Dibaca sebagian / hanya di-grep: `liquidity/page.tsx` (1.454 baris), `burn-liquidity`, `subscription/page`, `ai-research`, `developer`, `TokenScanner`, `TokenCard`, `raydium.ts`, `chain/solana`, `TokenSelectorModal`, `ai/analyze`. **Prompt di paket ini mewajibkan agent membaca area itu penuh sebelum mengubahnya.**

---

## 1. Ringkasan eksekutif

| Area | Nilai | Catatan singkat |
|---|---|---|
| Keamanan | **Belum aman** | 1 secret bocor di zip, auth MCP bisa di-bypass, endpoint open-proxy, fee swap kemungkinan salah |
| Fungsionalitas | Cukup, banyak bug logika | scoring salah untuk mcap=0, config RPC bercabang, scanner dikunci wallet |
| Arsitektur | Sedang | Header/Sidebar di-mount ulang per halaman, file monolit 1.454 baris, rate-limiter ditulis 6× |
| Desain / UI | **Tampak amatir** | font Trebuchet MS, tombol bevel 2000-an, ikon unicode, 243 inline style, tidak ada landing |
| Tooling | Lemah | tidak ada script `test`, tidak ada ESLint, tidak ada CI, dependency tak dideklarasikan |
| Dokumentasi | Banyak tapi sebagian basi | README bilang "11 vuln", report akhir bilang 28; `.agents/` & `docs/reports/` ikut ter-zip |

Keputusan rilis dari report internal sendiri: **NOT READY**. Audit ini setuju, dengan tambahan temuan yang tidak tercatat di report internal (ditandai ★ NEW).

---

## 2. Temuan Keamanan & Dana

Severity: **P0** = blokir rilis/berisiko dana atau akun · **P1** = harus sebelum publik · **P2** = perbaiki di sprint ini · **P3** = nice-to-have.

| ID | Sev | Temuan | Bukti | Perbaikan → prompt |
|---|---|---|---|---|
| GH-S01 ★ | **P0** | **API key plaintext di dalam zip.** `.continue/agents/new-config.yaml` berisi `apiKey` berawalan `sk-pi7d…` (agentrouter.org). `.gitignore` tidak mengecualikan `.continue/`. | `.continue/agents/new-config.yaml:8` | **Rotate key sekarang (tindakan manual user)**, hapus folder, tambah ke `.gitignore`, cek git history → 01 |
| GH-S02 ★ | **P0** | **Entitlement proof tidak terikat ke wallet.** `GET /api/subscription/verify?wallet=X` menerbitkan proof HMAC untuk wallet mana pun **tanpa tanda tangan**. Payload proof tidak memuat wallet. `POST /api/mcp/call` mengambil `walletAddress` dari body, bukan dari proof → siapa pun yang tahu alamat wallet berlangganan bisa memakai plan-nya, dan quota per-wallet bisa di-bypass dengan mengganti `walletAddress` tiap request. Endpoint nonce ada tetapi **tidak dipakai** oleh verify maupun call. | `api/subscription/verify/route.ts`, `lib/subscription/verifier.ts:157-200`, `api/mcp/call/route.ts:154-210`, `lib/mcp/auth.ts` | Challenge–response bertanda tangan, proof memuat `sub=wallet`, call route menurunkan wallet dari proof → 01 |
| GH-S03 ★ | **P0** (fungsi+revenue) | **Konfigurasi fee swap Jupiter hampir pasti salah.** `feeAccount` diisi **alamat wallet** (`PLATFORM_FEE_WALLET`). Jupiter mewajibkan `feeAccount` berupa *token account* (ATA) dari mint input/output. Akibatnya swap bisa ditolak atau fee tidak tertagih. Selain itu `platformFeeBps` & `feeAccount` dikirim dari browser → fee bisa dilewati siapa pun yang memanggil API langsung. *(Belum diuji on-chain; prompt 07 mewajibkan tes devnet/mainnet kecil sebelum klaim selesai.)* | `components/swap/SwapUI.tsx:191,265-270`, `api/jupiter/swap/route.ts:91-111` | Server menentukan fee, derive ATA, validasi, tes nyata → 07 |
| GH-S04 ★ | **P1** | **`/api/ai/inference` adalah open proxy ke Ollama**: tanpa auth, tanpa rate-limit, `prompt` tak dibatasi panjangnya, `maxTokens` tak dibatasi, GET membocorkan model aktif. Siapa pun bisa membakar GPU/CPU server. | `api/ai/inference/route.ts` | Jadikan internal, batasi, rate-limit → 01 |
| GH-S05 | **P1** | **`/api/upload` tanpa auth & validasi lemah.** Validasi MIME memakai `file.type` (dikontrol klien), tidak ada cek magic-bytes; `name/symbol/description` tidak divalidasi/dibatasi; pesan error Pinata diteruskan ke klien; siapa pun bisa menghabiskan kuota Pinata (limit 10/mnt/IP mudah dipalsukan). | `api/upload/route.ts:43-115` | Magic-bytes, skema zod, auth session, pesan error generik → 01 |
| GH-S06 | **P1** | **Rate limiter in-memory, ditulis ulang 6×, tidak pernah dibersihkan** di keenam route (Map tumbuh tanpa batas); tidak konsisten antar instance serverless; `X-Forwarded-For` elemen pertama dipercaya begitu saja (aman hanya di balik proxy tepercaya seperti Vercel). Sudah diakui sebagai SEC-25, tapi memory-leak-nya belum. | `jupiter/quote`, `jupiter/swap`, `upload`, `subscription/verify`, `mcp/call`, `nonce` | Satu modul `rateLimit` + backend KV opsional → 09 |
| GH-S07 | **P1** | **CSP lemah**: `script-src 'unsafe-inline' 'unsafe-eval'`, `connect-src https: wss:` (wildcard seluruh internet). Header hanya ada di `vercel.json` → tidak berlaku di host lain. | `vercel.json` | Nonce via middleware, allowlist `connect-src`, pindah ke `next.config.js` → 09 |
| GH-S08 | **P1** | **Dependency rentan**: `next@14.2.35` (1 critical), `bigint-buffer` (via spl-token), `raydium-sdk-v2@0.2.45-alpha`. Report akhir: 28 vuln (1 critical, 4 high, 23 moderate). Docs/README masih menulis "11". | `docs/FINAL_RELEASE_REPORT.md §1` | Upgrade terisolasi + audit ulang → 02 |
| GH-S09 ★ | **P2** | **Dependency tak dideklarasikan**: kode meng-import `bs58` dan `@noble/curves` (`lib/mcp/auth.ts`) tapi keduanya **tidak ada di `package.json`** — hanya hidup karena hoisting transitif (lock: bs58 4.0.1 + custom `bs58.d.ts`). Install bersih di versi dependency lain bisa pecah. | `package.json`, `lib/mcp/auth.ts:6-7`, `types/bs58.d.ts` | Deklarasikan eksplisit → 02 |
| GH-S10 ★ | **P2** | Perbandingan HMAC `sig !== expectedSig` tidak constant-time. | `lib/subscription/verifier.ts:181` | `timingSafeEqual` → 01 |
| GH-S11 | **P2** | `console.log` aktif di route inference (14 `console.log` di `src/`), data transaksi ikut ter-log (SEC-19), `localStorage` di-parse tanpa skema (SEC-18), CSV export tanpa sanitasi formula (SEC-11), `Notification.requestPermission()` dipanggil saat mount tanpa gesture (SEC-13). | `useScanner.ts:49-63,288,336,401` | → 06 / 09 |
| GH-S12 ★ | **P2** | UI menawarkan **opsi "lock LP"** padahal `lockLpTokens` sengaja dinonaktifkan (SEC-02). Pengguna bisa memilih fitur yang pasti gagal / menyesatkan. | `liquidity/page.tsx:451,832-850` | Sembunyikan/disable dengan label jelas → 07 |
| GH-S13 | **P3** | `PLATFORM_FEE_WALLET` dan `PLATFORM_FEE_RECEIVER` di-hardcode di 2 tempat; `NEXT_PUBLIC_PLATFORM_FEE_WALLET` ada di `.env.example` tapi **tidak pernah dibaca** kode. | `constants.ts:3`, `create-token/page.tsx:82` | Satu sumber dari env tervalidasi → 02 |

---

## 3. Temuan Fungsional & Logika

| ID | Sev | Temuan | Bukti | → |
|---|---|---|---|---|
| GH-F01 ★ | **P1** | **Konfigurasi RPC bercabang 3 arah**: `SolanaProvider` memakai `NEXT_PUBLIC_RPC_URL` (fallback ke endpoint pihak ketiga `extrnode`), `network/defaults.ts` memakai `NEXT_PUBLIC_MAINNET_RPC_URL`, server verify memakai `SOLANA_RPC_URL` dengan default **mainnet walau app di devnet**. Satu mainnet tapi dua variabel; mudah salah set di produksi. | `SolanaProvider.tsx:18-22`, `network/defaults.ts:31-45`, `subscription/verify/route.ts:140` | 02 |
| GH-F02 ★ | **P1** | **Scoring salah untuk market cap = 0 (data tidak ada)**: `else if (mcap <= 250_000)` terpenuhi saat `mcap=0` → token tanpa data mcap dapat **+8 poin**; di `hitungGemScore` `marketCap < 300_000` juga lolos → +2. Token tak berdata diberi skor lebih tinggi. Juga `ageHours \|\| 999` memperlakukan umur 0 sebagai 999 jam. | `lib/scoring.ts` (blok "MCap rendah", `umur`) | 06 |
| GH-F03 ★ | **P1** | **Deteksi narrative pakai `includes()` substring** → `"ai"` cocok dengan *Rain, Main, Tails, Hair*; `"cat"` cocok *Education, Catch*; `"real"` cocok *Realm*. Logika yang sama **disalin 3×** (`useScanner`, `TokenScanner`, `TokenCard`). Label "Trending Narrative" jadi tidak bermakna. | `useScanner.ts:25-37`, `TokenScanner.tsx:44-57`, `TokenCard.tsx:35-55` | 06 |
| GH-F04 | **P1** | **Scanner dikunci di balik koneksi wallet**, padahal hanya memakai API publik. Ini membunuh konversi: pengunjung baru melihat "Connect Wallet" kosong. | `dashboard/scanner/page.tsx:54-70` | 06 |
| GH-F05 | **P1** | **Polling 15 detik langsung dari browser + fetch per-token (N+1)** ke DexScreener, dengan cache-buster `?t=Date.now()` yang menghancurkan cache. Rawan 429 begitu >1 tab/pengguna. DexScreener mendukung banyak alamat dalam satu request; tidak dimanfaatkan. | `useScanner.ts:83-110,344` | 06 |
| GH-F06 ★ | **P2** | `API_PUMPFUN_GRADUATED` = URL yang **sama persis** dengan `API_LATEST_PROFILES` — fitur "pump.fun graduated" hanya nama, bukan data berbeda. | `constants.ts:11-12` | 06 |
| GH-F07 | **P2** | Risk analyzer: `top10HolderPercent` memakai `getTokenLargestAccounts` (top **20**, bukan 10) dan menyertakan akun vault/pool LP sehingga hampir semua token terlihat "terkonsentrasi"; pembagian integer BigInt. Skor risiko menambah konstanta 20 poin ke semua token (limitasi #9). | `riskAnalyzer.ts`, `docs/KNOWN_LIMITATIONS.md #8-9` | 06 |
| GH-F08 ★ | **P1** | **Header menampilkan kontrol scanner (Mode/Preset/Quick Swap) di halaman `/` (Overview)** yang tidak terhubung ke state apa pun → tombol mati. Offset konten di-hardcode (44 / 80 / 96 px) sehingga tumpang tindih saat header membungkus baris. | `Header.tsx:32,81-127`, `page.tsx:26`, `globals.css .page-content-*` | 04 |
| GH-F09 ★ | **P1** | **Navigasi tidak konsisten**: Header+Sidebar dipasang ulang di tiap halaman; Sidebar hanya ada di `/` dan `/settings` — halaman scanner, create-token, liquidity, burn tidak punya sidebar. Di mobile, tombol hamburger (`fixed top-3 left-3 z-50`) menimpa logo Header (juga `z-50`). | `grep <Sidebar` → 2 file; `Sidebar.tsx:93-99` | 04 |
| GH-F10 | **P1** | **Halaman `/` hanya placeholder**: "—", "Live data coming soon", 3 EmptyState. Tidak ada landing page, tidak ada penjelasan produk. | `app/page.tsx` | 04, 05 |
| GH-F11 | **P2** | `EXPLORER_BASE_URL` memilih explorer dari `NEXT_PUBLIC_NETWORK==='devnet'`, tapi **default app adalah devnet saat env kosong** → link tx devnet menuju Solscan mainnet. Link Solscan lain tidak membawa `?cluster=` (SEC-14). 6+ tempat memformat URL explorer sendiri-sendiri. | `constants.ts:38-40`, `SwapUI.tsx:462`, `burn-liquidity:447`, `create-token:309-313` | 07 |
| GH-F12 | **P2** | `SwapUI` mengambil saldo token **satu-per-satu secara sekuensial** (`for … await getParsedTokenAccountsByOwner`) → lambat & boros RPC. | `SwapUI.tsx:150-168` | 07 |
| GH-F13 | **P2** | Monolit: `liquidity/page.tsx` 1.454 baris (32 hook state/komponen), `create-token` 526, `burn-liquidity` 525, `SwapUI` 474 — sulit diuji. Supply di create-token masih di-parse float (SEC-12). | `wc -l` | 07 |
| GH-F14 | **P2** | 9× `alert()` untuk error/sukses; toast memakai emoji (✅ ❌). Campuran bahasa Indonesia & Inggris dalam satu layar. | `grep alert(`, `SwapUI.tsx` | 03, 07 |
| GH-F15 | **P2** | Tidak ada script `test` (padahal 97 test ada), ESLint tidak dikonfigurasi, tidak ada CI. `package.json` memuat `description` salah ("tanpa backend atau server" — padahal ada 10 API route), `main: next.config.js`, `license: ISC` vs README. | `package.json` | 02 |
| GH-F16 ★ | **P2** | **Kebersihan zip/repo**: `tsconfig.tsbuildinfo` (260 KB), `next-env.d.ts`, `.agents/tasks/` (592 KB artefak agent), 12 laporan fase di `docs/reports/`, `.continue/`. Report internal sendiri mencatat 3 file belum di-commit. | `du`, FINAL_RELEASE_REPORT #7 | 02 |
| GH-F17 | **P3** | Tidak ada `public/` — **tidak ada favicon, OG image, robots.txt, sitemap, manifest**. Judul/meta generik, bahasa `lang="id"` sementara UI sebagian besar Inggris. Meta description "Find the next 100x gem" = klaim finansial menyesatkan untuk produk risiko tinggi. | `layout.tsx`, `ls public` | 04, 05 |
| GH-F18 | **P3** | Font: hanya `Share Tech Mono` yang dimuat (via `<link>` manual, bukan `next/font`); font UI `Trebuchet MS/Verdana` tidak dimuat → tampilan beda per OS, CLS, request pihak ketiga. | `layout.tsx:16-17`, `tailwind.config.js` | 03 |

---

## 4. Audit Desain & UX (alasan web "belum profesional")

Palet warna **dipertahankan** (lihat `specs/DESIGN_SPEC.md §2`). Yang dirombak adalah *segalanya selain warna*.

| ID | Masalah | Bukti | Dampak |
|---|---|---|---|
| GH-D01 | **Tipografi 2000-an**: Trebuchet MS 13px, Share Tech Mono, tanpa hierarki ukuran. | `globals.css body`, `tailwind fontFamily` | Terlihat seperti forum lama / tool internal |
| GH-D02 | **Tombol bevel** (`border-top` terang / `border-bottom` gelap, radius 0) — gaya Windows klasik. Wallet adapter di-override agar ikut gaya ini. | `.btn-classic`, `.wallet-adapter-button` | Kontras gaya dengan modal wallet bawaan (radius 8) |
| GH-D03 | **Ikon = karakter unicode** (`⊞ ◎ ✦ ≋ ◈ ⇄ ⚙ ●`) dan emoji di toast. Render beda tiap font/OS, tidak bisa diwarnai/di-align konsisten, tidak aksesibel. | `Sidebar.tsx:14-22`, `SwapUI` toasts | Sinyal "tidak jadi" |
| GH-D04 | **Tidak ada design system yang dipakai**: 2 komponen tombol (`Button`, `GemButton` + `.btn-classic`), 243 `style={{}}` inline (SwapUI 64, subscription 52, TokenSelector 37, ai-research 27), 282 hex hardcode padahal token ada. | audit grep | Tampilan tidak konsisten, mustahil retheme |
| GH-D05 | **Kontras gagal WCAG AA** untuk teks kecil: `#777777` di `#1a1a1a` = **3.89:1**, di `#242424` = **3.47:1** (butuh 4.5); teks putih di tombol `#c7871c` = **3.04:1**; `#d9534f` di kartu = **3.92:1**. Teks `text-[10px]` dipakai luas. | hitung rasio (lihat spec §2.3) | Sulit dibaca, gagal aksesibilitas |
| GH-D06 | **Densitas info berantakan**: font 10–11px untuk label penting, uppercase tracking di mana-mana, kartu token tanpa hierarki (skor, risiko, narrative, aksi bersaing). | `TokenCard.tsx`, `TokenScanner.tsx` | Pengguna tak tahu harus lihat apa dulu |
| GH-D07 | **Tidak ada landing/brand layer**: tidak ada hero, proposisi nilai, bukti kepercayaan, penjelasan risiko, pricing, FAQ, footer, disclaimer. | `app/page.tsx` | Pengunjung baru tidak tahu produk ini apa |
| GH-D08 | **State UI tidak lengkap/inkonsisten**: loading (skeleton ada di scanner saja), error pakai `alert`, empty state generik berikon unicode, tidak ada 404/error/loading route, tidak ada halaman Settings fungsional. | grep | Terasa belum selesai |
| GH-D09 | **Responsif tambal-sulam**: breakpoint via class global di `globals.css` + padding-top hardcode; tidak ada mobile bottom navigation; tabel tidak punya mode kartu. | `globals.css:200-399` | Mobile rapuh (mayoritas pengguna crypto mobile) |
| GH-D10 | **Tidak ada motion/feedback yang halus**; hanya `transition: background .1s` dan `pulse`. Tidak ada `prefers-reduced-motion`. | `globals.css` | Terasa kaku |

---

## 5. Yang sudah BAGUS — jangan dirusak

1. Proxy Jupiter server-side dengan validasi parameter ketat (regex base58, batas angka, timeout) — pertahankan polanya.
2. Default network **devnet**, mainnet harus opt-in tervalidasi (`network/defaults.ts`).
3. Burn LP sudah punya guard (cek mint authority = pool Raydium CPMM), pakai decimals nyata.
4. Gateway MCP: guard ukuran params 10 KB, sanitizer output, quota per plan, timeout per tool.
5. 97 unit test + dokumen limitasi yang **jujur** (`KNOWN_LIMITATIONS.md`) — pertahankan budaya ini.
6. Adapter chain terabstraksi (`ChainAdapter`) — fondasi multichain bagus; jangan ditulis ulang.
7. Palet warna & token `gem.*` — **dipertahankan sesuai permintaan**.

---

## 6. Urutan pengerjaan yang direkomendasikan

```
01 SECURITY_HOTFIX      ← P0, wajib pertama
02 FOUNDATION_TOOLING   ← deps, env, ESLint, CI, upgrade Next
03 DESIGN_SYSTEM        ← token, font, komponen dasar
04 APP_SHELL_ROUTING    ← route group, shell, redirect, SEO
05 LANDING_PAGE         ← halaman utama sebelum dApp
06 SCANNER_REWORK       ← data layer, scoring, UI scanner
07 TRADING_PAGES        ← swap fee, create token, liquidity, burn
08 PAGES_POLISH         ← overview, AI, pricing, developers, settings
09 BACKEND_HARDENING    ← rate limit bersama, CSP nonce, validasi
10 QA_RELEASE_GATE      ← e2e, a11y, performa, verdict jujur
```

Alasan urutan: keamanan sebelum kosmetik; fondasi (deps/env/lint) sebelum refactor besar; design system sebelum halaman apa pun disentuh; shell+routing sebelum landing (landing butuh route group); scanner sebelum halaman lain karena dipakai landing & overview.

## 7. Tindakan manual yang HANYA bisa dilakukan Anda

1. **Rotate/hapus API key agentrouter** yang bocor (GH-S01) — lakukan sebelum zip/repo ini dibagikan ke mana pun.
2. Jika repo pernah di-push ke GitHub dengan `.continue/` ter-commit: anggap key sudah bocor publik; rotate saja, jangan bergantung pada hapus history.
3. Siapkan: RPC mainnet berbayar (Helius/QuickNode), akun Jupiter portal (API key), Pinata JWT, dan (opsional) Upstash Redis untuk rate limit bersama.
4. Putuskan bahasa UI: paket ini default **English** (audiens crypto global, lebih profesional); semua teks dipusatkan agar bisa ditambah Bahasa Indonesia nanti.
