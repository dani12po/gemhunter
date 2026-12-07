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
| 01 SECURITY_HOTFIX | PARTIAL (T1+T2 DONE, T3-T5 pending) | TBD |
| 02 FOUNDATION_TOOLING | PENDING | |
| 03 DESIGN_SYSTEM | PENDING | |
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

- T3-T5 dari PROMPT-01 (open proxy inference, upload validasi, console.log cleanup) — dikerjakan di langkah berikutnya
