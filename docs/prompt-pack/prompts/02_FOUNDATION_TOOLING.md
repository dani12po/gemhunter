# PROMPT 02 — FOUNDATION: DEPS, ENV, TOOLING, CI

> Baca dulu: `00_MASTER_ORCHESTRATOR.md`, `00_AUDIT_REPORT.md` (GH-S07, S08, S09, S13, F01, F11 bagian konstanta, F15, F16, F18 bagian provider).
> Prasyarat: Prompt 01 selesai & hijau. Tidak ada perubahan visual di fase ini.

## Tujuan
Membuat fondasi yang bisa dipercaya: dependency eksplisit & aman, konfigurasi lingkungan **satu sumber**, lint/test/CI berjalan, repo bersih. Semua fase berikutnya bergantung pada ini.

## Tugas

### T1 — `package.json` jujur & lengkap (GH-S09, GH-F15)
- Perbaiki metadata: `name: "gemhunter"`, `description` yang benar (Solana token scanner & trading toolkit, ada API server-side), hapus `main`, `keywords` diisi, `license` selaras dengan README (tanya user jika README tidak menyebut; default `UNLICENSED` + `private: true`).
- Deklarasikan eksplisit: `bs58`, `@noble/curves`, `zod`. Jika `bs58` v5/v6 membawa tipe sendiri, **hapus** `src/types/bs58.d.ts` dan sesuaikan import (cek `lib/mcp/auth.ts` dan semua pemakai); jika tidak, pertahankan d.ts.
- Scripts:
  ```json
  "dev":"next dev","build":"next build","start":"next start",
  "lint":"next lint","typecheck":"tsc --noEmit",
  "test":"vitest run","test:watch":"vitest",
  "format":"prettier --write .","format:check":"prettier --check .",
  "check":"npm run typecheck && npm run lint && npm test",
  "e2e":"playwright test"
  ```
  (`lint` mengikuti versi Next yang dipakai; jika Next ≥ 16 menghapus `next lint`, pakai `eslint .`.)

### T2 — Upgrade keamanan dependency (GH-S08) — **commit terpisah**
1. `npm audit --json > docs/reports/npm-audit-before.json`.
2. Tentukan versi `next` minimum yang menutup advisory critical (lihat output audit). Upgrade **hanya** itu dulu (+ `eslint-config-next` yang sepaket). Baca changelog breaking-change; sesuaikan `next.config.js`, `route.ts` (mis. perubahan `params`/`cookies`/caching) dan fix compile error.
3. Jalankan gerbang. Jika build gagal 3 kali pada masalah yang sama → STOP & lapor (R6).
4. `npm audit` lagi → simpan `npm-audit-after.json`. Untuk sisa advisory (`bigint-buffer`, `raydium-sdk-v2 alpha`): periksa apakah ada versi perbaikan yang kompatibel; jika upgrade memecah API Raydium, **jangan paksa** — tulis keputusan risiko (accepted/mitigated + alasan) di `docs/SECURITY_FINDINGS.md` dan angka **nyata** di README/KNOWN_LIMITATIONS (hapus angka "11" yang basi).
5. Hapus `overrides` yang tidak lagi diperlukan; jelaskan yang dipertahankan.

### T3 — Environment satu sumber kebenaran (GH-F01, GH-S13)
Buat `src/lib/env/server.ts` dan `src/lib/env/client.ts` (zod; server-only memakai `import 'server-only'`):

| Variabel | Lingkup | Aturan |
|---|---|---|
| `NEXT_PUBLIC_SOLANA_NETWORK` | client | `devnet` \| `mainnet-beta`, default `devnet` |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | client | URL https; **wajib** jika network=mainnet-beta (error jelas saat build/startup, bukan fallback diam-diam) |
| `SOLANA_RPC_URL` | server | default = sama dengan jaringan aktif (devnet jika devnet) — **bukan** mainnet hardcode |
| `NEXT_PUBLIC_PLATFORM_FEE_WALLET` | client | base58 valid; sumber tunggal fee wallet |
| `PLATFORM_FEE_BPS` | server+client konstanta | 0–1000, default 50 |
| `JUPITER_API_KEY`, `PINATA_JWT` atau `PINATA_API_KEY/SECRET`, `PINATA_GATEWAY_URL` | server | opsional/fitur |
| `SUBSCRIPTION_VERIFIER_SECRET` | server | ≥ 32 char di production |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, `ALLOWED_ORIGIN` | server | |
| `UPSTASH_REDIS_REST_URL/TOKEN` | server | opsional (fase 09) |

- Hapus varian lama (`NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_MAINNET_RPC_URL`, `NEXT_PUBLIC_DEVNET_RPC_URL`, `NEXT_PUBLIC_NETWORK`) → sediakan **alias deprecated dengan peringatan** satu versi, lalu dokumentasikan penghapusan. Update `network/defaults.ts`, `SolanaProvider`, `verify` route, `constants.ts`, dan semua pemakai (`grep`).
- **Hapus fallback RPC pihak ketiga `extrnode`**. Tanpa RPC dikonfigurasi di mainnet → error eksplisit dan halaman `/app` menampilkan Banner "RPC not configured" (UI sederhana, dirapikan fase 04).
- Satu fee wallet: hapus literal alamat di `constants.ts` dan `create-token/page.tsx`; baca dari env tervalidasi. **Jangan mengubah alamat** — pindahkan nilai lama ke `.env.local.example` sebagai contoh dengan komentar "ganti dengan wallet Anda". (R4)
- `constants.ts`: hapus `COLORS` (tidak dipakai), `API_PUMPFUN_GRADUATED` (duplikat, GH-F06; periksa pemakai), perbaiki `EXPLORER_BASE_URL` → fungsi `explorerTxUrl(sig, network)`, `explorerAddressUrl(addr, network)` di `src/lib/explorer.ts` dengan `?cluster=devnet` benar (GH-F11). Ganti semua link manual (`grep solscan explorer.solana`) dengan helper ini.
- Perbarui `.env.local.example` lengkap (semua variabel di atas, termasuk OLLAMA/ALLOWED_ORIGIN/SOLANA_RPC_URL yang hilang), tanpa nilai rahasia.

### T4 — Lint, format, CI (GH-F15)
- ESLint flat config dengan `next/core-web-vitals`, `@typescript-eslint` recommended, aturan: `no-console` (allow `warn`,`error`), `no-restricted-syntax` untuk `alert(`, `@typescript-eslint/no-explicit-any` = **warn** (turunkan bertahap; catat jumlah awal 65 di laporan), `react-hooks/exhaustive-deps` = error.
- Prettier (`singleQuote`, `semi`, `printWidth 100`, `trailingComma all`) + `.prettierignore` (docs/prompt-pack, .next, lock). Jalankan format **sekali** dalam commit terpisah `style: apply prettier` agar diff logika tidak tercampur.
- `.github/workflows/ci.yml`: Node LTS, `npm ci`, `typecheck`, `lint`, `test`, `build`, `npm audit --audit-level=high` (non-blocking dengan `continue-on-error: true` dulu, dicatat), cache npm. Jika repo bukan GitHub, tetap tulis file dan jelaskan.
- Perbaiki `vitest.config.ts` agar alias `@/` bekerja (tsconfig paths) dan coverage dasar (`v8`), threshold belum dipaksa.

### T5 — Header keamanan pindah ke kode (sementara)
- Pindahkan header statis dari `vercel.json` ke `next.config.js` `headers()` (agar berlaku di host mana pun). **Pertahankan nilai CSP saat ini** — pengetatan (nonce, allowlist) dikerjakan fase 09. Hapus duplikasi di `vercel.json` (sisakan `framework`).
- Redirect legacy **belum** (fase 04).

### T6 — Kebersihan repo (GH-F16)
- Hapus dari tree: `tsconfig.tsbuildinfo`, `next-env.d.ts` (sudah di .gitignore; generated), `.agents/`, `.continue/` (sudah di T01 prompt 01).
- `docs/reports/*` (12 file) dan `docs/FINAL_RELEASE_REPORT.md` → pindah ke `docs/archive/phase-reports/` (jangan dihapus; ini sejarah). Perbarui tautan di `docs/IMPLEMENTATION_STATUS.md` dan README.
- Perbaiki klaim basi di README/KNOWN_LIMITATIONS (jumlah vuln, "lint not configured", dsb.) agar selaras kenyataan setelah fase ini.
- `SolanaProvider`: ganti `require('@solana/wallet-adapter-react-ui/styles.css')` dengan `import` di layout app (tanpa mengubah perilaku); font Google `<link>` dibiarkan sampai fase 03.

## Larangan
- ❌ Jangan mengganti `@solana/wallet-adapter-*` atau `@raydium-io/*` ke library lain. ❌ Jangan mengubah logika bisnis. ❌ Jangan `--force`/`--legacy-peer-deps` tanpa mencatat alasan. ❌ Jangan menaikkan semua dependency "sekalian".

## Acceptance Criteria
1. `npm ci` bersih dari nol (hapus `node_modules` dulu) → `npm run check` hijau → `npm run build` hijau.
2. `grep -rn "NEXT_PUBLIC_RPC_URL\|NEXT_PUBLIC_MAINNET_RPC_URL\|NEXT_PUBLIC_NETWORK\|extrnode" src` → hanya di lapisan alias deprecated.
3. `grep -rn "GFK2JGbzQ8b3" src` → **0** hasil (alamat hanya di `.env.local.example`).
4. `grep -rn "solscan.io\|explorer.solana.com" src` → hanya di `lib/explorer.ts`.
5. `package.json` memuat `bs58`, `@noble/curves`, `zod`; `npm ls bs58 @noble/curves` tidak menunjukkan "extraneous/missing".
6. `npm audit` sesudah ≤ sebelum, dan **critical = 0** atau keputusan risiko tertulis dengan alasan teknis. Angka di README/KNOWN_LIMITATIONS = angka nyata.
7. CI file ada; `.gitignore` & repo bersih (tidak ada tsbuildinfo/.agents/.continue).
8. Tes: jumlah ≥ sebelum; tes env (zod) menutup kasus mainnet tanpa RPC → error.

## Output
`docs/reports/PROMPT-02-REPORT.md`; lampirkan `npm-audit-before/after.json` di `docs/reports/`.
