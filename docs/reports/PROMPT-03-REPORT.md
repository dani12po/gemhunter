# PROMPT-03 REPORT — DESIGN SYSTEM (PARSIAL: T1 + T2)

**Fase**: 03 DESIGN_SYSTEM — bagian T1 (Token) dan T2 (Utilitas) SAJA.
**Status**: PARTIAL — T3 (komponen), T4 (halaman referensi `_design`), T5 (migrasi halaman) belum dikerjakan (dijadwalkan sesi berikutnya).
**Branch**: `upgrade/pro-redesign`
**Tanggal**: 2026-12-08

## T1 — Token (sumber tunggal)

### `src/styles/tokens.css` (BARU)
- 19 token warna `--gh-*` dengan HEX identik dengan DESIGN_SPEC §2.1 (terkunci, R5).
- 19 var RGB channel `--gh-*-rgb` (agar `<alpha-value>` Tailwind bekerja, mis. `bg-gem-amber/10`).
- Skala spacing (4px grid), radius (6/8/12/16/full), shadow (modal/overlay), motion (120–320ms + easing `cubic-bezier(.2,.8,.2,1)`), z-index, `--topbar-h: 56px`, `--sidebar-w: 248px`.
- **Alias legacy** `--gem-*` + `--bg-*`/`--text-*`/`--accent*`/dst. dipetakan ke `var(--gh-*)` — dipakai halaman lama via inline `style` (TEMP, dihapus fase 04–08).

### `src/styles/globals.css` (BARU, menggantikan `src/app/globals.css`)
- `@import './tokens.css'` + `@tailwind base/components/utilities`.
- Base: body bg/teks token, `color-scheme: dark`, focus ring amber 2px offset 2px, `::selection` tint amber (color-mix 25%), scrollbar custom halus, font `var(--font-sans)`.
- `@media (prefers-reduced-motion: reduce)` mematikan semua animasi/transition.
- Keyframes `spin`/`shimmer`, helper `.no-scrollbar/.hide-scrollbar/.animate-shimmer/.gem-focus` dipertahankan (dipakai TokenSelectorModal, GemButton).
- Class responsif ad-hoc lama dipindah ke `@layer components` sebagai **TEMP** (komentar `TEMP(remove in prompt 04-08)`): `btn-classic/btn-accent/btn-green/btn-red` (bevel dihilangkan, flat + token; teks tombol aksen = `--gh-bg` sesuai §2.3), `stats-bar`, `token-grid`, `filter-inputs`, `liquidity-grid`, `create-token-grid`, `header-nav/controls/presets`, `desktop-nav/hamburger-btn/mobile-menu`, `token-card-header/left/right`, `page-content-scanner`.
- `*{margin:0;padding:0}` dihapus (bentrok preflight).
- Override wallet-adapter dipindah & di-token-kan (radius 8, tanpa bevel).
- `src/app/globals.css` **dihapus** setelah semua pengguna bermigrasi.

### `tailwind.config.ts` (BARU, menggantikan `.js`)
- Semua warna via `rgb(var(--gh-*-rgb) / <alpha-value>)`.
- Namespace semantik baru `gh.*` (bg, surface, card, card-hover, raised, border, border-subtle, subtle, text, muted, accent/accent-dim, positive/positive-dim, negative/negative-dim, info, purple, sol-green).
- Nama flat untuk kenyamanan: `surface`, `raised`, `subtle`, `muted`, `accent`, `positive`, `negative`, `info`, `network.{purple,green}`.
- Alias `gem.*` DIPERTAHANKAN selama migrasi (halaman lama tetap jalan, termasuk `bg-gem-amber/10`).
- Warna ungu lama `background/surface/card` (#0a0a0f dst.) dan `solana.*` duplikat DIHAPUS (dipakai nol tempat).
- `fontFamily` → `var(--font-sans)`/`var(--font-mono)`.

### `src/styles/fonts.ts` (BARU)
- `Inter` + `JetBrains_Mono` via `next/font/google` (subset latin, display swap) → CSS variable `--font-sans`/`--font-mono`.
- `src/app/layout.tsx`: import `styles/globals.css`, `className` variable font, `<html lang="en">`, `<link>` Google Fonts dihapus, body tanpa inline style.
- Referensi Trebuchet/Verdana/Share Tech Mono dihapus dari: page.tsx, liquidity, create-token, burn-liquidity, subscription, ai-research, Header, TokenScanner, SwapUI.

## T2 — Utilitas

### `src/lib/cn.ts` (BARU)
- `cn()` = clsx + tailwind-merge.

### `src/lib/format.ts` (DIPERLUAS)
- Baru: `formatUsd`, `formatCompact`, `formatPercent` (tanda +/-), `formatPrice` (subscript notation `0.0₄1234`), `shortAddress` (`abcd…wxyz`), `timeAgo` (`12s/5m/3h/2d/1mo/1y ago`).
- Lama dipertahankan: `formatAngka`, `formatHarga`, `formatUmur`, `fmtNum`, `escHtml` (dipakai halaman lama).
- `src/lib/__tests__/format.test.ts`: **50 tes** (0, negatif, sangat kecil, besar, NaN, null/invalid, custom params) — semua hijau.

### `scripts/check-contrast.mjs` (BARU)
- Parse tokens.css; validasi: (a) 19 token ada, (b) HEX = palet terkunci §2.1, (c) channel RGB sinkron dengan HEX, (d) 16 pasangan teks ≥ 4.5:1, (e) 2 pasangan `--gh-subtle` didokumentasikan sebagai dilarang untuk teks bermakna (3.89/3.47).
- Semua pasangan PASS. Pasangan kunci: text/bg 14.20, muted/card 6.68, amber/bg 8.59, **bg pada amber 8.59** (teks tombol primer), bg pada amber-dim 5.73, bg pada green-dim 4.88, text pada red-dim 5.18, blue/card 5.24.

### `scripts/check-no-raw-hex.mjs` (BARU)
- Scan `src/**/*.ts(x)` kecuali `src/styles/**`, `tailwind.config.ts`, opengraph/icon; allowlist `allow-hex:` per baris.
- MODE WARNING (exit 0) — akan jadi error di fase 08.
- **Baseline audit: 282 hex (audit awal) → 236 baris ber-hex saat ini** (sebagian sudah berkurang via fase 01–02). Dipakai sebagai angka awal pelacakan.
- `layout.tsx` memakai `// allow-hex: matches locked token --gh-bg` untuk meta theme-color.

### package.json + CI
- `check` = `typecheck && lint && test && node scripts/check-contrast.mjs`.
- Script baru `check:hex`.
- CI: step `Check contrast (design tokens)` + step hex audit (warning-only).

## Dependency baru (R8)
`clsx`, `tailwind-merge`, `class-variance-authority` (dipakai T3 nanti), `lucide-react` (dipakai T3 nanti). Alasan: dibutuhkan design system fase 03, tercantum dalam daftar yang disetujui orchestrator.

## Quality Gate (bukti)

```
npx tsc --noEmit   → 0 error
npm run lint       → 0 error, 110 warning (warning lama, tidak bertambah signifikan)
npx vitest run     → 12 files, 173/173 tests PASS (123 + 50 format baru)
npm run build      → PASS (20 routes)
node scripts/check-contrast.mjs → PASS (semua pasangan ≥ 4.5:1)
git status --short → bersih setelah commit
```

Verifikasi tambahan:
```
Select-String Trebuchet|Verdana|Share Tech src → 0 hasil
tailwind.config.ts → semua warna rgb(var(--gh-*-rgb) / <alpha-value>)
```

## Yang sengaja TIDAK dikerjakan (sesi ini T1+T2 saja)
- T3: komponen `src/components/ui/*` (Button CVA, Radix, sonner, dll.)
- T4: halaman `/_design`
- T5: migrasi import halaman ke komponen baru
- Screenshot QA — menyusul bersama T3–T5.

## Catatan / backlog
- `GemButton` + `Button` lama + class `btn-classic` masih dipakai (TEMP) — dihapus di T3/T5.
- Halaman lama masih memakai inline `style` + `var(--gem-*)` (alias token, tidak pecah) — dibersihkan fase 04–08.
- Wallet-adapter base CSS membawa `@import` Google Fonts (DM Sans) dari package `@solana/wallet-adapter-react-ui/styles.css` — bawaan library, override kita tetap jalan; dicatat, tidak diubah (di luar scope).
- `metadata.description` masih "Find the next 100x gem on Solana" — copywriting landing adalah fase 05.
