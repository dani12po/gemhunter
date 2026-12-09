# PROMPT-10 PLAN — QA, Aksesibilitas, Performa & Release Gate

**Date:** 2026-12-08  
**Branch:** upgrade/pro-redesign

## Ruang lingkup

Verifikasi independen akhir. Tidak ada fitur baru. Perbaikan kecil diizinkan jika terjadi regresi.

## Langkah-langkah

1. **T1a** — Bersihkan dan jalankan gate penuh: `npm ci` → `tsc` → `lint` → `vitest` → `build` → `audit`; simpan di `PROMPT-10-GATES.txt`
2. **T1b** — Matriks audit GH-S01..S13, GH-F01..F18, GH-D01..D10 dengan bukti nyata
3. **T1c** — Grep pola berbahaya; jalankan scan-secrets.mjs
4. **T2a** — `vitest --coverage` pada lib kritis; laporkan % nyata
5. **T2b** — Setup Playwright + axe-core; buat e2e/ dengan 7 skenario mocked
6. **T2c** — Aksesibilitas axe-core pada semua route
7. **T2d** — Screenshot route di 375/1280
8. **T3**  — Build output analisis (chunk size, wallet-adapter), Lighthouse ditandai MANUAL
9. **T4**  — Checklist desain dari kode (grep checks)
10. **T5** — Update README, CHANGELOG, KNOWN_LIMITATIONS, IMPLEMENTATION_STATUS
11. **T6** — Tulis FINAL_RELEASE_REPORT.md dengan verdict jujur

## Risiko

- npm ci membutuhkan koneksi internet dan bisa lambat (~5 menit)
- Playwright membutuhkan browser Chromium yang diunduh
- E2E dengan mocked network bisa flaky jika routing berubah
- Lighthouse tidak bisa dijalankan tanpa browser UI — ditandai MANUAL
- Coverage mungkin di bawah 85% untuk beberapa file — laporkan apa adanya

## File yang akan diubah/dibuat

- `docs/reports/PROMPT-10-PLAN.md` (ini)
- `docs/reports/PROMPT-10-GATES.txt`
- `docs/reports/PROMPT-10-REPORT.md`
- `docs/FINAL_RELEASE_REPORT.md` (ganti, arsipkan lama)
- `docs/archive/FINAL_RELEASE_REPORT-phase-pack-1.md` (arsip lama)
- `docs/prompt-pack/STATUS.md` (update fase 10)
- `docs/KNOWN_LIMITATIONS.md` (update)
- `docs/CHANGELOG.md` (update)
- `docs/IMPLEMENTATION_STATUS.md` (update)
- `README.md` (update)
- `e2e/*.spec.ts` (baru)
- `playwright.config.ts` (baru)
