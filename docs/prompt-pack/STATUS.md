# STATUS — Pro Redesign Pack

Branch: `upgrade/pro-redesign` (dari master `2ed8a2f`).

## Baseline (sebelum fase 01, 2026-12-08)

| Perintah | Hasil |
|---|---|
| `npx tsc --noEmit` | 0 error |
| `npx vitest run` | 97/97 pass (7 files) |
| `npm run build` | PASS (20 routes, first-load shared 87.7 kB) |
| `npm audit` | 28 vulnerabilities (1 critical, 4 high, 23 moderate, 0 low) — diketahui sejak phase-10 gate (SEC-23/24/26) |

Catatan baseline:
- 3 file (burn-liquidity, liquidity, globals.css) berisi sisa restyling terputus dari pack sebelumnya — diamankan di commit `8a73d46` di branch ini.
- `npm run lint` belum ada (ESLint belum terkonfigurasi — akan dikerjakan fase 02).
- Key Jupiter yang terindikasi bocor (GH-S01): ROTASI MANUAL oleh user, agent tidak bisa.

## Tabel status fase

| Fase | Status | Commit |
|---|---|---|
| 01 SECURITY_HOTFIX | **DONE** | T1+T2: c96d7cd / T3+T4+T5: 6b6662c |
| 02 FOUNDATION_TOOLING | **DONE** | e3e8c0f (env) / f573ed8 (lint) / fb16123 (prettier) / 59c8490 (ci) / 64218e6 (headers) / b0cf444 (cleanup) |
| 03 DESIGN_SYSTEM | **PARTIAL** (T1+T2 done; T3-T5 next) | 83266cb / 29372b0 / 4649646 / 9e42367 |
| 04 APP_SHELL_ROUTING | PENDING | |
| 05 LANDING_PAGE | PENDING | |
| 06 SCANNER_REWORK | PENDING | |
| 07 TRADING_PAGES | PENDING | |
| 08 PAGES_POLISH | PENDING | |
| 09 BACKEND_HARDENING | PENDING | |
| 10 QA_RELEASE_GATE | PENDING | |

## T1+T2 Summary (selesai)

### T1 — Secret bocor (GH-S01)
- `.continue/` tidak ada di working tree (sudah bersih dari sesi sebelumnya)
- `.gitignore` diperbarui: `.continue/`, `.agents/`, `*.tsbuildinfo`, `.env*` (kecuali `.env.local.example`)
- `git log --all -p -S 'sk-pi7d' -- .continue` → **kosong** (secret tidak pernah ter-commit di branch ini)
- `scripts/scan-secrets.mjs` dibuat — scan src/ dan root, exit 1 jika ada secret
- `src/lib/__tests__/secrets.test.ts` dibuat — 3 tes hijau
- **TINDAKAN MANUAL WAJIB USER**: Rotate API key agentrouter (berawalan sk-pi7d…). Jika repo pernah di-push publik dengan key ini, anggap bocor dan rotate saja.

### T2 — Auth berbasis tanda tangan wallet (GH-S02, S10)
- `src/lib/security/rateLimit.ts` — Map + pruning, shared module
- `src/lib/security/challenge.ts` — stateless challenge: `createChallenge`, `verifyChallengeToken`, `verifyWalletSignature`
- `src/app/api/auth/challenge/route.ts` — `GET /api/auth/challenge?wallet=...`
- `src/app/api/auth/session/route.ts` — `POST /api/auth/session` (HMAC verify → Ed25519 → proof)
- `src/lib/subscription/verifier.ts` — `createEntitlementProof(result, sub)` menambah `sub` + `aud`; `verifyProof` memeriksa keduanya; semua HMAC comparison pakai `timingSafeEqual`
- `src/app/api/mcp/call/route.ts` — `walletAddress = proof.sub`; body walletAddress hanya divalidasi (harus cocok atau ditolak)
- `src/app/api/subscription/verify/route.ts` — tidak lagi mengembalikan `proof` (hanya `{plan, expiryTs, isActive, source}`)
- `src/app/api/mcp/auth/nonce/route.ts` — tambah `Deprecation: true` header + `_deprecated: true` di body
- `bs58` dan `@noble/curves` didaftarkan sebagai explicit dependency di `package.json` (bs58@6.0.0, @noble/curves@1.9.7)
- Docs diperbarui: MCP_API.md, MCP_SETUP.md, API_REFERENCE.md, developer/page.tsx
- Tes naik dari 97 → 109 (12 tes baru): walletAuth.test.ts (12 tes) + secrets.test.ts (3 tes) + security.test.ts diperbaiki
- npm audit: 28 vulns (tidak memburuk)

## Backlog (temuan di luar scope fase berjalan)

- GH-F05: polling 15 detik + cache-buster di useScanner → fase 06
- GH-F03: narrative detection substring → fase 06
- create-token console.error handler → fase 09

## T3+T4+T5 Summary (selesai — commit 6b6662c)

### T3 — /api/ai/inference bukan open proxy (GH-S04)
- `src/lib/ai/ollamaServer.ts` dibuat: callOllama(prompt, maxTokens, signal) — validasi ≤8000, clamp 1–1024, no prompt log
- `src/lib/log.ts` dibuat: debug(no-op prod)/info/error tanpa user data
- `src/app/api/ai/inference/route.ts`: POST→405, GET→{available} + rate-limit 10/mnt/IP
- `src/app/api/ai/analyze/route.ts`: import callOllama; quota dari proof.sub; PromptTooLongError→400

### T4 — /api/upload (GH-S05)
- `src/app/api/upload/route.ts` rewrite: wajib Bearer proof, magic-bytes (PNG/JPEG/GIF/WEBP), zod schema, rate-limit per sub+IP, error generik, filename sanitize
- `src/app/create-token/page.tsx`: getAuthProof() + proofCacheRef + Bearer header ke /api/upload

### T5 — Higiene (GH-S11)
- 0 console.log di src/ non-test (liquidity/page.tsx, raydium.ts, useScanner.ts → diganti log.debug atau dihapus)
- useScanner.ts: localStorage schema v1 guard (R7)

### Quality Gate (T3+T4+T5)
- tsc: 0 error
- vitest: 119/119 (dari 109 → +10 tes baru)
- build: PASS
