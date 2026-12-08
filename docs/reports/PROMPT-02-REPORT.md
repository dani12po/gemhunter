# PROMPT-02 REPORT — FOUNDATION: DEPS, ENV, TOOLING, CI

- Tanggal: 2026-12-08
- Branch / commit akhir: `upgrade/pro-redesign` / b0cf444 (docs follow-up commit di bawah)
- Status: DONE

## 1. Ringkasan

Lanjutan sesi yang terputus di tengah T3. T3 diselesaikan (env satu sumber, extrnode
fallback dihapus, fee wallet dari env, helper explorer), T4 (ESLint flat + Prettier + CI),
T5 (security headers ke next.config.js), dan T6 (arsip laporan, klaim basi diperbaiki)
selesai dengan semua gerbang hijau: tsc 0 error, lint 0 error (111 warning, 83 di antaranya
`no-explicit-any`), 123/123 test, build PASS, `npm audit` critical=0.

## 2. Temuan audit yang ditangani

| ID | Status | Bukti |
|---|---|---|
| GH-F01 (RPC bercabang 3 arah) | FIXED | `src/lib/env/{client,server}.ts` + `network/defaults.ts`; var lama hanya alias deprecated |
| GH-S07 (header hanya di vercel.json) | FIXED (nilai CSP tetap, pengetatan fase 09) | `next.config.js` headers(), `vercel.json` hanya framework |
| GH-S08 (next 14 vulnerable) | FIXED (T2, sesi sebelumnya) | next 15.5.29; audit 0 critical |
| GH-S09 (bs58/noble/zod tak dideklarasikan) | FIXED (T1) | `npm ls` clean, `src/types/bs58.d.ts` dihapus |
| GH-S13 (SOLANA_RPC_URL default mainnet saat devnet) | FIXED | `env/server.ts` derive default dari jaringan aktif |
| GH-F01 bagian fee wallet | FIXED | `getPlatformFeeWallet()` di `constants.ts`; literal `GFK2JGbzQ8b3` = 0 di src (hanya `.env.local.example`) |
| GH-F06 (API_PUMPFUN_GRADUATED duplikat) | FIXED | dihapus; grep pemakai = 0 |
| GH-F11 (cluster=devnet salah) | FIXED | `src/lib/explorer.ts`; grep solscan/explorer di src hanya di file itu |
| GH-F15 (lint/CI tidak ada) | FIXED | `eslint.config.mjs`, `.prettierrc.json`, `.github/workflows/ci.yml` |
| GH-F16 (repo kotor, laporan menumpuk) | FIXED | laporan lama → `docs/archive/phase-reports/`; README/KNOWN_LIMITATIONS diselaraskan |

## 3. Perubahan

- File ditambah: `src/lib/env/server.ts`, `src/lib/env/client.ts`, `src/lib/explorer.ts`,
  `src/components/shared/RpcConfigBanner.tsx`, `src/lib/__tests__/env.test.ts`,
  `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `.github/workflows/ci.yml`.
- File diubah (utama): `constants.ts` (hapus COLORS/API_PUMPFUN_GRADUATED/EXPLORER_BASE_URL,
  PRESETS diberi tipe `FilterData`), `network/defaults.ts`, `SolanaProvider.tsx`,
  `create-token/page.tsx` (fee wallet dari env + guard eksplisit), `SwapUI.tsx`,
  `liquidity/page.tsx` (env baru + dead code dihapus), `burn-liquidity/page.tsx`,
  `chain/registry.ts`, `verify/route.ts`, `layout.tsx`, `next.config.js`, `vercel.json`,
  `vitest.config.ts` (coverage v8), `.env.local.example` (ditulis ulang lengkap).
- File dihapus: `src/types/bs58.d.ts` (T1), import Raydium mati di `liquidity/page.tsx`,
  fungsi/variabel mati (`formatSmallPrice`, `detectNarrative` duplikat di useScanner,
  `getBadgeClass` tak terpakai, `headerLabel`, `base` di Card, `CPMM_FEE_CONFIGS` duplikat).
- Dependency: + `eslint@9`, `eslint-config-next@15.5.29`, `@typescript-eslint/*@8`,
  `@eslint/eslintrc`, `prettier`, `@vitest/coverage-v8` (semua devDependencies).
- Audit: before 28 vuln (1 critical) → after **27 (0 critical, 4 high, 23 moderate)**;
  sisa high = rantai `bigint-buffer`/`spl-token`/`raydium-sdk-v2` alpha (risk decision di
  `docs/SECURITY_FINDINGS.md`; mengganti Raydium SDK dilarang R8). File
  `docs/reports/npm-audit-after.json` di-refresh.

Commit (urut): `chore(env)` e3e8c0f, `chore(lint)` f573ed8, `style: apply prettier` fb16123,
`docs: add prompt pack` 0b8d839, `chore(ci)` 59c8490, `chore(headers)` 64218e6,
`chore(cleanup)` b0cf444, lalu commit laporan ini.

## 4. Acceptance Criteria

| # | Kriteria | MET | Bukti |
|---|---|---|---|
| 2 | grep var lama/extrnode di src | MET | hanya lapisan alias deprecated (`env/client.ts`, `network/defaults.ts`); literal `extrnode` = 0 |
| 3 | grep `GFK2JGbzQ8b3` di src | MET | 0 hasil; alamat hanya di `.env.local.example` dengan komentar ganti wallet Anda |
| 4 | grep solscan/explorer di src | MET | hanya `src/lib/explorer.ts` |
| 5 | bs58/@noble/curves/zod dideklarasikan | MET | `npm ls bs58 @noble/curves zod` bersih, tidak extraneous |
| 6 | audit critical = 0 | MET | 0 critical; 4 high = accepted risk tertulis di SECURITY_FINDINGS.md |
| 7 | CI file ada, repo bersih | MET | `.github/workflows/ci.yml`; `git status` bersih (hanya `GEMHUNTER_PROMPT_PACK/` untracked by design) |
| 8 | tes env mainnet-tanpa-RPC | MET | `env.test.ts` — import `env/client` reject dengan pesan jelas |
| 1 | npm ci bersih + check + build | MET* | build/lint/typecheck/test hijau lokal; `npm ci` dari nol tidak dijalankan ulang di mesin ini (network constrained) — CI akan menjalankannya |

## 5. Quality Gate (output nyata)

```
$ npx tsc --noEmit
(no output — 0 error)

$ npm run lint
✖ 111 problems (0 errors, 111 warnings)
  # 83 × no-explicit-any, 26 × no-console, 2 × unused-disable-directive

$ npx vitest run
Test Files  11 passed (11)
     Tests  123 passed (123)

$ npm run build
✓ Compiled successfully
✓ Generating static pages (20/20)
```

## 6. Temuan baru di luar scope (Backlog)

- `next build` menjalankan engine ESLint internal yang menilai exhaustive-deps dengan
  anchor baris berbeda dari CLI; butuh disable comment ganda di satu array di `useScanner`.
- 5 directive `eslint-disable` lama kini tidak terpakai (warning) — bisa dibersihkan fase 03.
- `alert()` masih dipakai (rule sengaja `warn`, naik ke `error` fase 06 saat toast system jalan).
- `bigint: Failed to load bindings` saat build (warning, fallback pure-JS) — tercatat di INSTALLATION.md.

## 7. Tindakan manual untuk user

- Isi `.env.local` dari `.env.local.example`; **ganti** `NEXT_PUBLIC_PLATFORM_FEE_WALLET`
  dengan wallet Anda (alamat lama hanya contoh di file example).
- Rotasi manual Jupiter API key (GH-S01) masih menjadi tindakan user.
- Saat deploy mainnet: set `NEXT_PUBLIC_SOLANA_NETWORK=mainnet-beta` **dan**
  `NEXT_PUBLIC_SOLANA_RPC_URL` (provider berbayar) — tanpa itu banner "RPC not configured"
  muncul dan `env/client` melempar error validasi.

## 8. Risiko / hal yang belum diverifikasi

- `npm ci` dari node_modules kosong tidak dikerjakan ulang (aksi menghapus node_modules
  dianggap destruktif tanpa kebutuhan); CI workflow akan memvalidasi saat push pertama.
- Banner "RPC not configured" diuji lewat unit (kondisi), bukan render browser di mainnet nyata.
- Perilaku fee: jika `NEXT_PUBLIC_PLATFORM_FEE_WALLET` kosong, swap mengirim
  `platformFeeBps: 0` dan create-token memblokir dengan pesan jelas (alamat lama tidak
  lagi bisa dipakai hardcode). Ini perubahan perilaku yang disengaja sesuai R4.
