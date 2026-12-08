# DESIGN SPEC — GEM HUNTER Pro

Tujuan: tampilan setara produk fintech/analitik modern dengan **palet warna lama dipertahankan persis**. Yang berubah: tipografi, spacing, bentuk, ikon, komponen, layout, motion, hierarki informasi.

## 1. Prinsip

1. **Hierarki dulu, hiasan belakangan.** Satu fokus per area; warna aksen (amber) hanya untuk aksi utama & elemen terpilih.
2. **Warna = makna.** Hijau naik/aman, merah turun/bahaya, biru informasi netral, amber aksi/brand, ungu Solana hanya untuk identitas jaringan. Jangan pakai warna sebagai dekorasi acak.
3. **Datar & bernapas.** Permukaan dibedakan oleh langkah tone netral + border 1px, bukan bevel/bayangan tebal.
4. **Angka adalah bintang.** Angka memakai font mono/tabular, rata kanan di tabel, satuan konsisten.
5. **Mobile-first**, 375px adalah baseline, bukan afterthought.
6. **Aksesibel**: kontras AA, fokus terlihat, target sentuh ≥ 40px, `prefers-reduced-motion` dihormati.

## 2. Warna (TERKUNCI — dari `tailwind.config.js` & `globals.css` lama)

### 2.1 Token dasar (nilai HEX tidak boleh diubah)

| Token semantik | Nama lama | HEX | Peran |
|---|---|---|---|
| `--gh-bg` | `gem-bg` | `#1a1a1a` | latar halaman |
| `--gh-surface` | `gem-surface` | `#1e1e1e` | header, sidebar, panel dasar |
| `--gh-card` | `gem-card` | `#242424` | kartu, input |
| `--gh-card-hover` | `gem-card-hover` | `#2e2e2e` | hover/row terpilih |
| `--gh-raised` | `--bg-lighter` | `#383838` | tombol sekunder, chip |
| `--gh-border` | `gem-border` | `#444444` | border tegas |
| `--gh-border-subtle` | `gem-border-subtle` | `#3a3a3a` | pemisah halus |
| `--gh-text` | `gem-text` | `#e8e8e8` | teks utama |
| `--gh-muted` | `gem-muted` | `#aaaaaa` | teks sekunder |
| `--gh-subtle` | `gem-subtle` | `#777777` | **hanya** dekoratif/disabled/placeholder (lihat §2.3) |
| `--gh-amber` | `gem-amber` | `#f5a623` | aksen/brand, tombol primer |
| `--gh-amber-dim` | `gem-amber-dim` | `#c7871c` | hover/pressed aksen, border aksen |
| `--gh-green` | `gem-green` | `#5cb85c` | positif/aman |
| `--gh-green-dim` | `gem-green-dim` | `#449944` | latar tombol positif |
| `--gh-red` | `gem-red` | `#d9534f` | negatif/bahaya |
| `--gh-red-dim` | `gem-red-dim` | `#b03030` | latar tombol destruktif |
| `--gh-blue` | `gem-blue` | `#5b9bd5` | info/link |
| `--gh-purple` | `gem-purple` | `#9945ff` | identitas Solana (badge jaringan, aksen grafis) |
| `--gh-sol-green` | `gem-sol-green` | `#14f195` | identitas Solana (sangat hemat) |

### 2.2 Turunan yang BOLEH (bukan hue baru)

- **Tint transparan** dari token di atas: `color-mix(in srgb, var(--gh-amber) 12%, transparent)` untuk latar badge/banner; 8–16% untuk latar, 30–40% untuk border.
- **Langkah netral antar token** hanya dengan `color-mix` antara dua token netral yang berdekatan.
- **Teks dari hue status di atas kartu** (merah/biru kecil): boleh `color-mix(in srgb, var(--gh-red) 70%, #fff)` agar lolos AA — hue sama, hanya lebih terang.
- Gradien: hanya radial/linear **amber→transparan** atau **purple→transparan** pada latar hero dengan opasitas ≤ 18%. Dilarang gradien pelangi/neon.

**Dilarang**: hex baru, hue baru (teal, pink, cyan…), `#fff`/`#000` murni sebagai warna permukaan. (Warna narrative badge lama `#9b59b6 #f39c12 #3498db …` **dihapus**; narrative memakai badge netral + ikon, atau tint dari token.)

### 2.3 Aturan kontras (hasil hitung audit — wajib dipatuhi)

| Pasangan | Rasio | Aturan |
|---|---|---|
| `#e8e8e8` di `#1a1a1a` | 14.2 | teks utama ✅ |
| `#aaaaaa` di `#242424` | 6.68 | teks sekunder ✅ |
| `#f5a623` di `#1a1a1a` | 8.59 | teks/ikon aksen ✅ |
| `#1a1a1a` di `#f5a623` | 8.59 | **teks di tombol primer = `--gh-bg` (BUKAN putih)** |
| `#777777` di `#1a1a1a` | 3.89 ❌ | **dilarang untuk teks bermakna** (label, angka, deskripsi). Hanya placeholder/disabled/ikon dekoratif |
| `#ffffff` di `#c7871c` | 3.04 ❌ | jangan putih di atas amber-dim |
| `#ffffff` di `#449944` | 3.57 ❌ | tombol hijau: teks `--gh-bg` atau tint terang; atau hanya tombol outline |
| `#ffffff` di `#b03030` | 6.34 ✅ | tombol destruktif OK |
| `#d9534f` di `#242424` | 3.92 ❌ | merah kecil → pakai tint terang (§2.2) atau ukuran ≥ 18px/ikon |
| `#9945ff` di `#1a1a1a` | 3.85 ❌ | ungu hanya untuk grafis/badge besar, bukan teks kecil |

Validasi otomatis: tulis skrip `scripts/check-contrast.mjs` yang membaca token & gagal jika pasangan terdaftar < 4.5 (teks) / 3.0 (UI besar). Jalankan di CI.

## 3. Tipografi

- **UI**: `Inter` (variable) via `next/font/google`, `display: swap`, subset latin. Fallback: `system-ui, -apple-system, Segoe UI, Roboto, sans-serif`.
- **Mono / angka / alamat**: `JetBrains Mono` via `next/font`. `font-variant-numeric: tabular-nums` untuk semua angka di tabel & stat.
- Dilarang: Trebuchet MS, Verdana, Share Tech Mono, link `<link>` Google Fonts manual.

Skala (rem, basis 16px; body 14–15px untuk app, 16–18px untuk landing):

| Token | Ukuran/leading | Berat | Pakai untuk |
|---|---|---|---|
| `display` | 56/60 (≥1024), 40/44 (mobile) | 700, tracking -0.02em | hero landing |
| `h1` | 32/38 | 700 | judul halaman app |
| `h2` | 24/30 | 600 | judul seksi |
| `h3` | 18/26 | 600 | judul kartu/panel |
| `body` | 14/22 (app), 16/26 (landing) | 400 | isi |
| `small` | 13/20 | 400/500 | meta |
| `caption` | **12/16 minimum** | 500 | label, badge (tidak ada teks < 12px) |
| `mono-sm` | 12–13/18 | 500 | alamat, tx, angka kecil |

Uppercase + tracking hanya untuk label seksi kecil (maks 1 gaya, 12px, 0.06em), bukan untuk isi.

## 4. Spacing, bentuk, elevasi

- Grid spacing **4px**: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 96.
- Radius: `sm 6` (badge, chip) · `md 8` (input, tombol) · `lg 12` (kartu, panel) · `xl 16` (modal, hero mockup) · `full` (avatar, pill). Tidak ada radius 0 kecuali tabel penuh.
- Border: 1px `--gh-border-subtle` (default), `--gh-border` (input/hover).
- Elevasi: **tanpa bayangan** untuk kartu biasa. Modal/popover: `0 8px 32px rgb(0 0 0 / .45)` + border. Fokus: ring 2px `--gh-amber` offset 2px.
- Container: `max-w-[1200px]` (landing), `max-w-[1440px]` (app); padding sisi 16 (mobile) / 24 (tablet) / 32 (desktop).

## 5. Ikon

`lucide-react`, stroke 1.75, ukuran 16/18/20/24. Dilarang: karakter unicode sebagai ikon, emoji di UI (toast/tombol/judul). Logo: wordmark teks "Gem Hunter" + simbol SVG sederhana buatan sendiri (berlian/segi enam dalam warna amber) — **bukan** logo Solana/Jupiter/Raydium/DexScreener (hanya teks nama "Powered by" atau logo resmi bila punya izin).

## 6. Komponen (satu sumber di `src/components/ui/`)

Hapus duplikasi `Button` vs `GemButton` vs `.btn-classic`. API konsisten (`variant`, `size`, `loading`, `asChild`).

| Komponen | Varian/ukuran | Catatan |
|---|---|---|
| `Button` | primary (amber, teks `--gh-bg`), secondary (raised), outline, ghost, destructive, link · sm 32 / md 40 / lg 48 | `loading` menampilkan spinner & `aria-busy`; ikon kiri/kanan |
| `IconButton` | sama | wajib `aria-label` |
| `Input`, `NumberInput`, `Select`, `Textarea`, `Switch`, `Checkbox`, `RadioGroup`, `Slider` | tinggi 40 | label, helper, error (`aria-describedby`), prefix/suffix |
| `Card`, `Panel` | default / interactive | header-body-footer slot |
| `Badge` | neutral, amber, green, red, blue, purple · dot opsional | tint 12% + border 30%, teks sesuai §2.3 |
| `Stat` | label, value (mono), delta (▲▼ via ikon, warna + tanda +/-) | jangan hanya warna: sertakan tanda |
| `Table` / `DataTable` | sticky header, sort, density (compact/comfortable), baris hover, mode kartu < 768px | angka rata kanan, tabular-nums |
| `Tabs`, `SegmentedControl` | | keyboard arrow nav |
| `Dialog`, `Sheet` (drawer mobile), `Popover`, `DropdownMenu`, `Tooltip` | Radix | focus trap, ESC, scroll lock |
| `Toast` | `sonner`, success/error/info/loading | tanpa emoji; aksi "View tx" |
| `Skeleton`, `Spinner`, `ProgressBar` | | skeleton menyerupai layout asli |
| `EmptyState`, `ErrorState`, `Banner` | ikon lucide, judul, deskripsi, aksi | Banner: info/warning/danger |
| `CopyButton`, `AddressChip`, `TxLink`, `TokenAvatar`, `NetworkPill`, `RiskMeter`, `ScoreRing` | | alamat dipotong `abcd…wxyz`, tooltip penuh, salin 1 klik |
| `PageHeader` | judul, deskripsi, aksi, breadcrumb | dipakai semua halaman app |

Wallet Adapter: restyle modal & tombol memakai token (radius 8, tanpa `!important` berlebih; gunakan CSS variable & selector spesifik, bukan bevel).

## 7. Layout app

- **AppShell**: sidebar kiri 248px (collapsed 72px, status disimpan di localStorage) + topbar 56px (breadcrumb/judul, NetworkPill, tombol Quick Swap, WalletButton). Konten scroll di area utama; sidebar & topbar sticky.
- **Mobile (<768px)**: topbar ringkas + **bottom tab bar** 5 item (Scanner, Swap, Create, Liquidity, More) dengan safe-area inset; sidebar jadi Sheet.
- Tidak ada `padding-top` hardcode — tinggi topbar via CSS variable `--topbar-h`.
- Halaman kosong/error/loading konsisten (`loading.tsx`, `error.tsx`, `not-found.tsx` per segmen).

## 8. Motion

- Durasi 120–200ms, easing `cubic-bezier(.2,.8,.2,1)`. Hanya: fade/slide-up kecil saat mount, hover state, skeleton pulse lembut, countdown ring.
- Hormati `@media (prefers-reduced-motion: reduce)` → nonaktifkan semua selain perubahan warna.
- Dilarang: animasi looping dekoratif, parallax, auto-scrolling marquee harga.

## 9. Data-viz & status

- Perubahan harga: ikon ▲/▼ (lucide `TrendingUp/Down`) + tanda + warna. Sparkline (SVG sederhana) opsional di kartu token.
- Skor 0–100: `ScoreRing` + label teks (Low / Medium / High / Very High). Risiko: `RiskMeter` 3 segmen + teks. **Selalu tampilkan teks**, bukan hanya warna.
- Selalu tampilkan *kapan data diperbarui* ("Updated 12s ago") dan sumber ("DexScreener").

## 10. Salinan (copywriting)

Nada: tenang, presisi, jujur. Tidak ada janji profit. Dilarang: "100x", "moon", "guaranteed", "risk-free", "next gem" sebagai klaim. Boleh: "early-stage token discovery", "risk signals", "not financial advice". Disclaimer ringkas di footer landing & di bawah hasil scanner/swap.
