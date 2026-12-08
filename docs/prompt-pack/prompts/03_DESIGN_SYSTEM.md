# PROMPT 03 — DESIGN SYSTEM (token, font, komponen dasar)

> Baca dulu: `00_MASTER_ORCHESTRATOR.md`, `specs/DESIGN_SPEC.md` (SELURUHNYA), `00_AUDIT_REPORT.md` §4 (GH-D01…D10, GH-F14, GH-F18).
> Prasyarat: Prompt 01–02 selesai. Fase ini hanya membangun **fondasi visual & komponen**; halaman dirombak di fase 04–08.

## Tujuan
Mengganti tampilan "2000-an" dengan sistem desain modern **tanpa mengubah satu pun nilai warna**. Setelah fase ini: satu set token, satu set komponen, nol hex mentah di komponen, tipografi & ikon profesional, dan halaman lama tetap berfungsi (dengan tampilan sebagian sudah ter-upgrade lewat token).

## Tugas

### T1 — Token (sumber tunggal)
- Buat `src/styles/tokens.css` berisi **persis** variabel `--gh-*` dari DESIGN_SPEC §2.1 (nilai HEX tidak boleh berbeda), plus skala spacing/radius/shadow/motion/z-index/topbar-h.
- Buat `src/styles/globals.css` (menggantikan `src/app/globals.css`): `@tailwind` layers, import tokens, base (body bg/teks, `color-scheme: dark`, fokus ring amber, `::selection` tint amber, scrollbar halus), `@media (prefers-reduced-motion)`.
- **Hapus**: `*{margin:0;padding:0}` (bentrok dengan Tailwind preflight), `.btn-classic/.btn-accent/.btn-green/.btn-red`, class responsif ad-hoc (`.stats-bar`, `.token-grid`, `.filter-inputs`, `.page-content*`, `.liquidity-grid`, `.create-token-grid`, `.header-*`, `.desktop-nav/.hamburger-btn/.mobile-menu`) **setelah** memindahkan pemakainya ke utilitas Tailwind (cari pemakai dengan `grep` per class; jika halaman belum dirombak, buat padanan utilitas sementara di `@layer components` dengan komentar `TEMP(remove in prompt 0X)`).
- `tailwind.config.js` → `tailwind.config.ts`: warna **hanya** referensi ke `var(--gh-*)` (dengan `<alpha-value>` via `color-mix` atau format `rgb` channel). Pertahankan nama `gem.*` sebagai alias selama migrasi (agar halaman lama tak pecah), tambahkan nama semantik baru (`bg-surface`, `text-muted`, `border-subtle`, `accent`, `positive`, `negative`, `info`). Hapus warna tak terpakai (`background/surface/card` ungu lama, `solana.*` duplikat).
- Font: `src/styles/fonts.ts` dengan `next/font/google` (`Inter`, `JetBrains_Mono`) → CSS variable `--font-sans/--font-mono` → Tailwind `fontFamily`. Hapus `<link>` Google Fonts dan referensi Trebuchet/Verdana/Share Tech Mono di seluruh repo (`grep`).

### T2 — Utilitas
- `src/lib/cn.ts` (`clsx` + `tailwind-merge`). `src/lib/format.ts` diperluas: `formatUsd`, `formatCompact`, `formatPercent` (tanda +/-), `formatPrice` (angka kecil: `0.0₄1234` atau notasi ringkas), `shortAddress`, `timeAgo` — **dengan tes unit** (nilai 0, negatif, sangat kecil, besar, NaN/null).
- `scripts/check-contrast.mjs` (DESIGN_SPEC §2.3): parse `tokens.css`, hitung rasio untuk pasangan terdaftar, exit 1 jika < ambang. Tambah ke `npm run check` dan CI.
- `scripts/check-no-raw-hex.mjs`: gagal jika ada literal `#[0-9a-f]{3,8}` di `src/**/*.{ts,tsx}` **kecuali** `src/styles/**`, `tailwind.config.ts`, `opengraph-image.tsx`/`icon.svg` (yang perlu hex), dan baris dengan komentar `allow-hex: <alasan>`. Mulai sebagai **warning + daftar** (karena halaman lama masih ada), jadi **error** di akhir fase 08. Tulis jumlah awal (282) di laporan.

### T3 — Komponen (`src/components/ui/`)
Implementasikan seluruh daftar DESIGN_SPEC §6 dengan `class-variance-authority` + Radix + `lucide-react`. Persyaratan:
- API konsisten, `forwardRef`, mendukung `className`, `asChild` bila relevan, dan semua state: default/hover/active/focus-visible/disabled/loading/invalid.
- Tombol primer: latar `--gh-amber`, teks `--gh-bg`, hover `--gh-amber-dim` (cek kontras!). **Satu** `Button` — hapus `GemButton` dan `Button` lama; ubah semua import lama (`grep -rn "GemButton\|ui/Button"`), pertahankan prop yang dipakai (mapping `variant: default→secondary, accent→primary, green→success, red→destructive`).
- `Toast` memakai `sonner` (tema token) dan menggantikan `useToast/Toast.tsx` lama; hapus emoji di semua pesan (`grep -rn "✅\|❌\|⚠"`), ganti ikon lucide.
- `DataTable`: sticky header, sort, keyboard-navigable, `density`, mode kartu < 768px, slot `emptyState`/`loading` (skeleton), tidak ada inline style.
- `AddressChip` (+`CopyButton` dengan umpan balik "Copied"), `TxLink` (pakai `lib/explorer.ts`), `TokenAvatar` (fallback inisial bila gambar gagal, `next/image` dengan domain allowlist di `next.config.js`), `NetworkPill` (Mainnet hijau, Devnet biru, Testnet amber, Unknown netral — teks + dot), `ScoreRing`, `RiskMeter`, `Banner`, `PageHeader`.
- **Wallet adapter**: restyle `.wallet-adapter-*` via file `src/styles/wallet.css` memakai token (tombol 40px radius 8, modal radius 12 dengan border subtle, daftar wallet baris 56px hover `--gh-card-hover`). Hindari `!important` kecuali benar-benar perlu (komentar alasan).
- Aksesibilitas: label/aria untuk semua kontrol, `aria-live` untuk toast & status loading, fokus terkelola di dialog, target sentuh ≥ 40px.

### T4 — Halaman referensi internal
`src/app/(dev)/_design/page.tsx` (hanya aktif jika `process.env.NODE_ENV !== 'production'`, selain itu `notFound()`): menampilkan swatch token (+ rasio kontras terhitung), skala tipografi, semua komponen dan state-nya, di mobile & desktop. Ini rujukan visual untuk fase berikutnya dan bahan screenshot QA.

### T5 — Migrasi minimal halaman lama
Agar build tetap hijau dan tampilan tidak rusak: ganti import komponen lama ke yang baru dan hilangkan class global yang dihapus. **Jangan merombak layout halaman** (itu fase 04–08). Halaman lama boleh sementara terlihat campuran — catat di laporan.

## Larangan
- ❌ Hex baru / hue baru / `#fff`/`#000` sebagai permukaan. ❌ Efek neon/glow berlebih. ❌ Emoji/unicode sebagai ikon. ❌ `style={{}}` untuk warna/spacing di komponen baru (boleh hanya untuk nilai dinamis seperti lebar progress). ❌ Menambah library UI penuh (MUI, Chakra, shadcn CLI generate massal tanpa menyesuaikan token — menyalin pola shadcn boleh).

## Acceptance Criteria
1. `tokens.css` memuat 19 token warna dengan HEX identik tabel §2.1 (tes otomatis membandingkan).
2. `npm run check` mencakup `check-contrast` → hijau; tidak ada pasangan teks bermakna < 4.5:1.
3. `grep -rn "Trebuchet\|Verdana\|Share Tech\|btn-classic\|GemButton" src` → 0.
4. `grep -rn "alert(" src` tidak bertambah; toast tanpa emoji (`grep -rnP "[\x{2705}\x{274C}\x{26A0}]" src` → 0).
5. Halaman `/_design` memperlihatkan semua komponen; screenshot desktop (1280) + mobile (375) disimpan di `docs/reports/screens/03/`.
6. Tes unit komponen kunci (Button states, DataTable sort, AddressChip copy, format utils) hijau; `lib/format` coverage ≥ 90%.
7. Bundle: `next build` output tidak membesar > 15% dibanding baseline untuk route `/app/*` (catat angka).
8. Quality Gate hijau.

## Output
`docs/reports/PROMPT-03-REPORT.md` + `docs/design/COMPONENTS.md` (daftar komponen, props, contoh) + screenshot.
