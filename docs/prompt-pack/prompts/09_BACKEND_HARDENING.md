# PROMPT 09 — BACKEND HARDENING (rate limit bersama, CSP nonce, validasi, observability)

> Baca dulu: `00_MASTER_ORCHESTRATOR.md`, `00_AUDIT_REPORT.md` (GH-S06, S07, S11), `docs/THREAT_MODEL.md`, `docs/SECURITY_TEST_PLAN.md`, `docs/DEPLOYMENT.md`.
> **Baca penuh**: semua file di `src/app/api/**`, `src/lib/mcp/{quota,sanitizer,catalogue}.ts`, `src/lib/ai/rateLimiter.ts`, `src/lib/security/rateLimit.ts` (dari fase 01), `next.config.js`, `src/middleware.ts` (jika ada).
> Prasyarat: Prompt 01–08.

## Tujuan
Menyatukan mekanisme rate-limit/kuota, memperketat CSP tanpa merusak aplikasi, dan membuat semua endpoint punya validasi, bentuk error, dan logging yang seragam.

## Tugas

### T1 — Modul rate-limit tunggal (GH-S06)
`src/lib/security/rateLimit.ts` dengan antarmuka:
```ts
interface RateLimiter { limit(key: string, opts: {max:number; windowMs:number}): Promise<{allowed:boolean; remaining:number; resetAt:number}> }
```
- Backend **Upstash Redis** (`@upstash/ratelimit`, sliding window) bila `UPSTASH_REDIS_REST_URL/TOKEN` ada; jika tidak → backend memori dengan **pruning terjadwal** (hapus entri kedaluwarsa tiap N panggilan, batas ukuran map 10.000 → evict LRU) + peringatan log sekali "using per-instance limiter" di production.
- `getClientIp(req)` terpusat: pakai `x-vercel-forwarded-for`/`x-real-ip` bila `TRUST_PROXY=vercel`; selain itu ambil elemen **terakhir** yang dipercaya sesuai jumlah proxy `TRUSTED_PROXY_HOPS` (default 0 = pakai socket/`unknown`). Dokumentasikan; jangan percaya elemen pertama `x-forwarded-for` secara membabi buta.
- Ganti **keenam** salinan lama (`jupiter/quote`, `jupiter/swap`, `upload`, `subscription/verify`, `mcp/call`, `mcp/auth/nonce`) + route baru (`auth/*`, `market/*`, `ai/*`). Konfigurasi limit di satu tabel `RATE_LIMITS`.
- Kuota harian MCP (`quota.ts`) & AI (`rateLimiter.ts`) memakai penyimpanan yang sama (Redis `INCRBY` + `EXPIRE` ke tengah malam UTC) dengan fallback memori; hilangkan perilaku "per-instance" saat Redis tersedia. Tes atomik: 20 panggilan paralel tidak melewati batas.
- Respons 429 seragam: header `Retry-After`, `RateLimit-Limit/Remaining/Reset`.

### T2 — Bentuk API & validasi seragam
- `src/lib/api/respond.ts`: `ok(data, init)` & `fail(code, message, status, extra)` dengan bentuk `{ error: { code, message, requestId } }`; `requestId` UUID di header `X-Request-Id`. Terapkan ke semua route **kecuali** kontrak MCP publik yang sudah memiliki bentuk sendiri (jangan mengubahnya, R6).
- Tiap route: `zod` untuk query/body, batas ukuran body (cek `Content-Length` **dan** panjang aktual stream), `export const runtime = 'nodejs'` / `dynamic` eksplisit, timeout upstream.
- Header respons API: `Cache-Control: no-store` (kecuali `market/*`), `X-Content-Type-Options: nosniff`.
- CORS: `ALLOWED_ORIGIN` daftar (comma-separated) divalidasi; respons memantulkan origin **hanya** bila ada di daftar; `Vary: Origin`. Tes.

### T3 — CSP ketat dengan nonce (GH-S07)
- `src/middleware.ts`: nonce per request (`crypto.randomUUID()` base64), set `Content-Security-Policy` dinamis; teruskan nonce ke layout (`headers().get('x-nonce')`) untuk `<Script nonce>` & style bila perlu.
- Kebijakan target (sesuaikan setelah uji nyata):
  `default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic'; style-src 'self' 'unsafe-inline'` *(Tailwind/Next inline style; bila bisa nonce, lebih baik)*; `img-src 'self' data: https://dd.dexscreener.com https://cdn.dexscreener.com https://gateway.pinata.cloud https://ipfs.io https://arweave.net` *(verifikasi domain gambar token yang benar-benar dipakai; jangan menebak — baca `TokenAvatar` & hasil API)*; `font-src 'self'`; `connect-src 'self' <RPC host(s) dari env> wss://<RPC ws host> https://api.devnet.solana.com` *(+ host wallet bila dibutuhkan; **tidak ada** `https:`/`wss:` wildcard)*; `frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`.
  **Hapus `'unsafe-eval'` di production** (boleh di dev untuk HMR). Jika wallet adapter/Radix memerlukan sesuatu, dokumentasikan alasan tiap pengecualian.
- Mode `Content-Security-Policy-Report-Only` dulu; kumpulkan pelanggaran saat menelusuri semua halaman app (checklist di laporan), baru enforce. Endpoint `POST /api/csp-report` (rate-limited, log ringkas tanpa PII).
- Hapus duplikasi header dari `vercel.json`/config lama agar satu sumber.
- `Permissions-Policy`, HSTS (`preload` hanya bila domain siap — tanya user; default tanpa `preload`), `Referrer-Policy`, `Cross-Origin-Opener-Policy: same-origin` (uji wallet popup tidak rusak).

### T4 — Logging & observability
- `src/lib/log.ts` (JSON terstruktur: `level, msg, requestId, route, ms`), **redaction** (wallet, signature, token, prompt, header Authorization) + tes redaction.
- `GET /api/health` (`{status, version, uptime, deps:{rpc:boolean, redis:boolean, ollama:boolean|null}}`), cepat (timeout 2 dtk), tanpa data sensitif.
- Hook error tak tertangani (`error.tsx`/route try-catch) mengembalikan pesan generik + `requestId`.
- Opsional (tanya user sebelum menambah): integrasi Sentry/OTel — **jangan** tambahkan tanpa persetujuan (R8).

### T5 — Pengujian keamanan
Perluas `security.test.ts`: header CSP (tidak ada `unsafe-eval` di prod, `connect-src` tanpa wildcard), CORS (origin asing ditolak), rate-limit (paralel, reset, header), IP spoofing (`x-forwarded-for` palsu tidak mengganti kunci saat `TRUSTED_PROXY_HOPS=0`), body besar → 413/400, redaction log, semua route mengembalikan bentuk error seragam. Tambahkan skrip `scripts/smoke-api.mjs` yang memukul semua endpoint dengan input buruk dan memastikan tidak ada 500.

### T6 — Dokumentasi operasional
`docs/DEPLOYMENT.md` (variabel env final, Upstash, domain, CSP checklist, rollback), `docs/INCIDENT_RESPONSE.md` (rotasi secret: `SUBSCRIPTION_VERIFIER_SECRET`, Pinata, Jupiter key, RPC key), `docs/THREAT_MODEL.md` (perbarui dengan perubahan fase 01 & 09).

## Larangan
- ❌ Jangan mengubah path/kontrak publik MCP. ❌ Jangan menonaktifkan CSP "agar jalan" — gunakan Report-Only untuk investigasi. ❌ Jangan menambah layanan eksternal wajib (Redis harus opsional). ❌ Jangan log PII/wallet/prompt.

## Acceptance Criteria
1. `grep -rn "function checkRateLimit" src` → 0 (semua lewat modul tunggal); `grep -rn "new Map" src/app/api` → 0 untuk limiter.
2. Tes konkurensi kuota (paralel) hijau pada backend memori; jika Upstash tersedia di lingkungan, jalankan juga dan tempel hasil, jika tidak → tandai `NOT VERIFIED (no Redis)` + cara uji.
3. Header produksi (`next start`) ditempel: CSP tanpa `unsafe-eval`, tanpa `connect-src https:`; semua halaman app & marketing ditelusuri dengan Report-Only → **0 pelanggaran** (atau pengecualian terdokumentasi); setelah enforce, wallet connect/swap quote/scanner/upload masih berfungsi (checklist manual dengan bukti).
4. `smoke-api.mjs` menghasilkan 0 respons 500; semua error berbentuk seragam.
5. Redaction log teruji; tidak ada `console.log` di `src`.
6. Quality Gate hijau; `npm audit` tidak memburuk.

## Output
`docs/reports/PROMPT-09-REPORT.md`, hasil header produksi, checklist CSP, tabel `RATE_LIMITS`.
