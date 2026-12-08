# PROMPT 04 — APP SHELL, ROUTING, SEO

> Baca dulu: `00_MASTER_ORCHESTRATOR.md`, `specs/ROUTE_MAP.md`, `specs/DESIGN_SPEC.md §7`, `00_AUDIT_REPORT.md` (GH-F08, F09, F10, F17, D08, D09, S12 bagian UI).
> Prasyarat: Prompt 01–03 selesai.

## Tujuan
Satu shell aplikasi yang konsisten, struktur route baru (landing di `/`, dApp di `/app/*`), redirect dari URL lama, dan fondasi SEO. Wallet provider **hanya** untuk dApp.

## Tugas

### T1 — Route groups & provider
- Buat struktur sesuai `ROUTE_MAP.md`. Pindahkan halaman dengan `git mv` (jaga riwayat):
  `dashboard/scanner → (app)/app/scanner`, `create-token`, `liquidity`, `burn-liquidity → burn-lp`, `ai-research`, `subscription`, `settings`, `developer → (marketing)/developers`.
- `app/layout.tsx` (root): `<html lang="en">`, font variables, `metadata` dasar (`metadataBase`, template judul `%s · Gem Hunter`), `viewport` (`themeColor` = `--gh-bg`, `colorScheme: dark`). **Tanpa** wallet provider.
- `(app)/app/layout.tsx`: `SolanaProvider` + `QueryClientProvider` (`@tanstack/react-query`) + `Toaster` + `AppShell`. `SolanaProvider` memakai env baru (fase 02), `autoConnect` tetap, tambahkan penanganan error koneksi (toast, bukan crash).
- `(marketing)/layout.tsx`: `MarketingNav` + `Footer` (isi dikerjakan fase 05; sekarang stub fungsional dengan tautan benar).
- Halaman `/` sementara = stub marketing berisi judul + tombol "Launch App" (diganti fase 05). **Jangan** menghapus Overview lama — pindahkan ke `/app` dan rapikan di fase 08.

### T2 — AppShell
Implementasi DESIGN_SPEC §7:
- `Sidebar` (nav: Overview, Scanner, Swap, Create Token, Liquidity, Burn LP, AI Research, Subscription, Settings; grup "Trade", "Create", "Intelligence", "Account"), ikon lucide, state aktif memakai `usePathname` (prefix match benar untuk `/app` vs `/app/...`), tooltip saat collapsed, status collapsed disimpan `localStorage` (try/catch).
- `Topbar` 56px: tombol menu (mobile), judul/breadcrumb dari `PageHeader` context, `NetworkPill` (hook `useWalletNetwork` dipertahankan; tampilkan "Unknown network" jelas), tombol **Quick Swap** (membuka `SwapModal`, global — satu instance di shell, bukan per halaman), `WalletMultiButton` yang sudah di-restyle.
- **Mobile**: bottom tab bar 5 item + Sheet "More". Safe-area (`env(safe-area-inset-bottom)`). Hamburger lama dihapus (GH-F09: tumpang tindih logo).
- Konten: `<main id="content" tabIndex={-1}>`, `max-w-[1440px]`, padding responsif; **tanpa** `padding-top` hardcode (gunakan `--topbar-h`). Skip link.
- Hapus komponen `Header.tsx` lama (kontrol scanner pindah ke toolbar halaman scanner di fase 06; **sementara** pada halaman scanner render toolbar sederhana lokal agar fitur tetap bisa dipakai — catat TEMP).
- State global ringan (konteks) untuk `swapModalOpen`, `selectedToken` ke Quick Swap.

### T3 — Redirect & kompatibilitas
- `next.config.js` `redirects()` sesuai tabel ROUTE_MAP (permanent). Tes: `GET` tiap path lama → 308 ke path baru (tes menggunakan fungsi `redirects()` yang diekspor).
- Perbarui **semua** tautan internal (`grep -rn 'href="/' src`, `router.push`, `Link`), docs (`README`, `docs/*` yang menyebut path), contoh di halaman Developers.
- `fetch('/api/...')` tidak berubah.

### T4 — State halaman standar
Untuk `(app)/app`: `loading.tsx` (skeleton shell), `error.tsx` (ErrorState + tombol retry + id error), `not-found.tsx`. Root: `not-found.tsx`, `error.tsx`, `global-error.tsx`. Semua memakai komponen fase 03. `ErrorBoundary` lama dipertahankan hanya jika masih dibutuhkan widget tertentu.

### T5 — Settings yang fungsional (menggantikan "Coming soon")
`/app/settings` (client): 
- *Network*: tampilkan network aplikasi (dari env, read-only) dan network wallet terdeteksi; peringatan jika berbeda.
- *Trading defaults*: slippage default (0.5/1/2/3/5/custom), prioritas fee (auto/off), tampilkan konfirmasi sebelum swap (toggle) — disimpan `localStorage` dengan skema `zod` + versi (R7) via `src/lib/storage.ts` (get/set aman, try/catch, fallback memori).
- *Notifications*: toggle notifikasi browser — **permission diminta hanya saat toggle diaktifkan oleh klik** (GH-S11/SEC-13).
- *Data*: tombol "Clear local data" (filter scanner, watchlist, cache) dengan Dialog konfirmasi.
- Teks "Coming soon" dihapus; pengaturan yang belum didukung **tidak ditampilkan**.

### T6 — SEO & metadata dasar (GH-F17)
- `app/icon.svg` (simbol sederhana amber di atas `--gh-bg`; buatan sendiri), `apple-icon.png` (via `ImageResponse` atau file statis 180px), `manifest.ts` (name, short_name, theme/background dari token — pakai nilai hex token di file ini dengan komentar `allow-hex`), `robots.ts` (allow marketing, disallow `/api/` dan `/app/_design`), `sitemap.ts` (hanya route marketing publik), `opengraph-image.tsx` default.
- Per halaman `export const metadata` (title, description, `alternates.canonical`). Semua halaman `(app)` memakai `robots: { index: false, follow: false }`; hanya route marketing yang diindeks.
- Hilangkan klaim "100x" dari metadata. Deskripsi: "Real-time Solana token scanner with on-chain risk signals and non-custodial swaps."

## Larangan
- ❌ Jangan mengubah isi logika halaman (scanner/swap/liquidity) selain import/tautan/layout pembungkus. ❌ Jangan memasang `Header`/`Sidebar` di halaman. ❌ Jangan memakai `window.location` untuk navigasi internal. ❌ Jangan men-cache `localStorage` tanpa try/catch.

## Acceptance Criteria
1. `next build` menampilkan route sesuai ROUTE_MAP; `/` dan marketing tidak mengimpor `@solana/wallet-adapter-*` (verifikasi: `grep` pada chunk, atau `ANALYZE`/output "First Load JS" `/` < 120 KB; catat angka).
2. Semua redirect lama → baru lulus tes; `grep -rn '"/dashboard/scanner"\|"/burn-liquidity"\|"/create-token"' src` hanya di konfigurasi redirect/tes.
3. Navigasi keyboard penuh: Tab melewati skip-link → sidebar → konten; sidebar collapse bekerja; bottom tab bar muncul < 768px; tidak ada elemen yang menimpa elemen lain di 375/768/1280 (screenshot di `docs/reports/screens/04/`).
4. Quick Swap dapat dibuka dari topbar di semua halaman app; hanya 1 instance `SwapModal` ter-mount (tes/komentar).
5. Settings tersimpan & ter-restore setelah reload; data korup di `localStorage` tidak membuat crash (tes).
6. `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, ikon, OG default tersedia (curl lokal ke `next start`, tempel respons).
7. Quality Gate hijau.

## Output
`docs/reports/PROMPT-04-REPORT.md`, screenshot sebelum/sesudah, tabel peta route final.
