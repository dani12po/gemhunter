# PROMPT-03 PLAN — T1 + T2

**Fase**: T1 (Token) + T2 (Utilitas)
**Branch**: upgrade/pro-redesign
**Tanggal**: 2026-12-08

## File yang akan diubah

### T1 — Token
1. `src/styles/tokens.css` — BARU: 19 token --gh-* + spacing/radius/shadow/motion/z-index/topbar-h
2. `src/styles/globals.css` — BARU: @tailwind layers, import tokens, base, reduced-motion
3. `src/styles/fonts.ts` — BARU: Inter + JetBrains Mono via next/font/google
4. `src/app/layout.tsx` — update import ke styles/globals.css, hapus link fonts lama, tambah fonts
5. `tailwind.config.ts` — BARU: konversi dari .js, warna via var(--gh-*), pertahankan gem.* alias
6. `src/app/globals.css` — HAPUS setelah semua pengguna dimigrasikan

#### Class CSS yang perlu TEMP components:
- `btn-classic` → temp utilitiy di globals.css baru (dipakai di Header.tsx, TokenCard.tsx, dashboard/scanner/page.tsx)
- `btn-accent` → temp (Header.tsx, TokenCard.tsx, dashboard/scanner/page.tsx)
- `btn-green`, `btn-red` → temp (tidak ditemukan pemakai luar globals.css)
- `stats-bar` → temp (page.tsx, TokenScanner.tsx)
- `token-grid` → temp (TokenScanner.tsx x2)
- `filter-inputs` → temp (TokenScanner.tsx)
- `liquidity-grid` → temp (liquidity/page.tsx)
- `create-token-grid` → temp (create-token/page.tsx)
- `header-nav/header-controls/header-presets` → hanya di globals.css (tidak dipakai di TSX langsung)
- `desktop-nav/hamburger-btn/mobile-menu` → hanya di globals.css (tidak dipakai di TSX langsung)
- `token-card-header/left/right` → temp (TokenCard.tsx)
- `page-content-scanner` → temp (tidak ditemukan pemakai di TSX — hanya globals.css)
- `no-scrollbar/hide-scrollbar` → keep (dipakai TokenSelectorModal, GemButton uses gem-focus)
- `animate-shimmer` → keep
- `gem-focus` → keep (GemButton.tsx)

#### Trebuchet/Verdana/Share Tech yang akan diganti:
- `src/app/layout.tsx` → hapus link Google Fonts
- `src/app/globals.css` → (dihapus)
- `src/app/page.tsx` → hapus style fontFamily
- `src/app/liquidity/page.tsx` → hapus style fontFamily
- `src/app/create-token/page.tsx` → hapus style fontFamily
- `src/app/burn-liquidity/page.tsx` → hapus style fontFamily
- `src/app/subscription/page.tsx` → hapus style fontFamily
- `src/app/ai-research/page.tsx` → hapus style fontFamily
- `src/components/layout/Header.tsx` → hapus style fontFamily
- `src/components/scanner/TokenScanner.tsx` → hapus style fontFamily
- `src/components/swap/SwapUI.tsx` → hapus style fontFamily

### T2 — Utilitas
1. `src/lib/cn.ts` — BARU: clsx + tailwind-merge
2. `src/lib/format.ts` — perluas: formatUsd, formatCompact, formatPercent, formatPrice, shortAddress, timeAgo
3. `src/lib/__tests__/format.test.ts` — BARU: unit tests lengkap
4. `scripts/check-contrast.mjs` — BARU: parse tokens.css, hitung contrast ratio
5. `scripts/check-no-raw-hex.mjs` — BARU: scan hex literal di src
6. `package.json` — update script check + tambah check:hex
7. `.github/workflows/ci.yml` — tambah check-contrast step

## Urutan implementasi
1. Install dependencies (clsx, tailwind-merge, lucide-react, cva)
2. T1: tokens.css
3. T1: fonts.ts
4. T1: tailwind.config.ts (konversi + semantik baru)
5. T1: globals.css baru (dengan TEMP classes)
6. T1: layout.tsx (update import, hapus link fonts)
7. T1: Hapus fontFamily Trebuchet dari semua file
8. T1: Hapus src/app/globals.css
9. T2: cn.ts
10. T2: format.ts + tests
11. T2: check-contrast.mjs
12. T2: check-no-raw-hex.mjs
13. T2: package.json + ci.yml
14. Quality gate: tsc + lint + test + build + check-contrast
15. Commit

## Risiko
- tailwind.config.ts: Tailwind 3.x masih mendukung format ini dengan rgb channel
- tailwind.config.js harus dihapus setelah .ts dibuat (Tailwind tidak bisa dua config)
- next/font: Inter variable weight, JetBrains Mono regular
- Halaman yang menggunakan inline style fontFamily: cukup hapus property fontFamily saja (jangan rombak layout)
