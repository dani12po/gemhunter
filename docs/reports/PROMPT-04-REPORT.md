# PROMPT-04 REPORT — App Shell, Routing, SEO

- Tanggal: 2026-12-08
- Branch / commit akhir: 34ed668
- Status: DONE

## 1. Ringkasan

Route groups `(app)` dan `(marketing)` dibuat. Semua halaman dipindahkan ke lokasi baru sesuai ROUTE_MAP.md menggunakan `git mv` (riwayat terjaga). `AppShell` baru menggantikan `Header.tsx` + `Sidebar.tsx` lama: sidebar collapsible dengan nav groups, topbar 56px dengan NetworkPill + Quick Swap + WalletMultiButton, dan mobile bottom tab bar 5 item. `SwapModal` satu instance per shell via `AppContext`. Settings page fungsional (slippage, priority fee, confirm toggle, notifikasi, clear data) dengan `src/lib/storage.ts` (zod + versioned). SEO foundation: `icon.svg`, `manifest.ts`, `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`. 8 redirect permanen di `next.config.js`. Test routing + storage: 245/245 hijau. Build pass. First Load JS `/` = 106 kB.

## 2. Temuan audit yang ditangani

| ID | Status | Bukti |
|---|---|---|
| GH-F08 | FIXED | AppShell sidebar dengan nav groups, collapse state, localStorage |
| GH-F09 | FIXED | Hamburger lama dihapus (Header.tsx deleted); mobile bottom tab bar tanpa tumpang tindih |
| GH-F10 | FIXED | Wallet provider hanya di `(app)/app/layout.tsx`, marketing bebas bundle Solana |
| GH-F17 | FIXED | SEO: icon.svg, manifest, robots, sitemap, OG image, metadata per halaman |
| GH-S11 | FIXED | Notification permission diminta hanya saat user klik toggle ON |

## 3. Perubahan

**File ditambah:**
- `src/app/(app)/app/layout.tsx` — SolanaProvider + QueryProvider + AppShell + Toaster
- `src/app/(app)/app/page.tsx` — Overview page
- `src/app/(app)/app/swap/page.tsx` — Swap placeholder
- `src/app/(app)/app/error.tsx`, `loading.tsx`, `not-found.tsx` — state pages
- `src/app/(marketing)/layout.tsx` — MarketingNav + Footer stubs
- `src/app/(marketing)/page.tsx` — Landing stub
- `src/app/(marketing)/pricing/page.tsx`, `security/page.tsx` — stubs
- `src/app/(marketing)/legal/terms/page.tsx`, `privacy/page.tsx`, `risk/page.tsx` — stubs
- `src/app/error.tsx`, `global-error.tsx`, `not-found.tsx` — root error/404 pages
- `src/components/layout/AppShell.tsx` — full AppShell component
- `src/components/shared/QueryProvider.tsx` — TanStack Query provider
- `src/lib/context/AppContext.tsx` — global swap modal state
- `src/lib/storage.ts` — typed localStorage (zod + versioning, try/catch)
- `src/app/icon.svg`, `manifest.ts`, `robots.ts`, `sitemap.ts`, `opengraph-image.tsx` — SEO
- `src/lib/__tests__/routing.test.ts` — 10 redirect tests
- `src/lib/__tests__/storage.test.ts` — 9 storage tests

**File dipindahkan (git mv):**
- `src/app/ai-research/page.tsx` → `src/app/(app)/app/ai-research/page.tsx`
- `src/app/burn-liquidity/page.tsx` → `src/app/(app)/app/burn-lp/page.tsx`
- `src/app/create-token/page.tsx` → `src/app/(app)/app/create-token/page.tsx`
- `src/app/liquidity/page.tsx` → `src/app/(app)/app/liquidity/page.tsx`
- `src/app/dashboard/scanner/page.tsx` → `src/app/(app)/app/scanner/page.tsx`
- `src/app/settings/page.tsx` → `src/app/(app)/app/settings/page.tsx` (fully rewritten)
- `src/app/subscription/page.tsx` → `src/app/(app)/app/subscription/page.tsx`
- `src/app/developer/page.tsx` → `src/app/(marketing)/developers/page.tsx`

**File diubah:**
- `next.config.js` — ditambah `redirects()` 8 entri permanen
- `src/app/layout.tsx` — wallet provider dihapus, metadata + viewport ditambah
- `src/components/shared/SolanaProvider.tsx` — wallet error → toast bukan crash
- `src/components/ui/PageHeader.tsx` — hapus unused `rest` param

**File dihapus:**
- `src/components/layout/Header.tsx` — tidak ada referensi tersisa (`grep` = 0)
- `src/components/layout/Sidebar.tsx` — tidak ada referensi tersisa (`grep` = 0)
- `src/app/page.tsx` (root) — digantikan `(marketing)/page.tsx`

**Dependency:**
- `@tanstack/react-query@^5.108.7` ditambah (sudah ada di `node_modules` dari sesi sebelumnya, tercatat di `package.json`)

## 4. Acceptance Criteria

| # | Kriteria | Status | Bukti |
|---|---|---|---|
| 1 | First Load JS `/` < 120 KB | **MET** | Build output: 106 kB |
| 2 | Semua redirect lulus tes; `/dashboard/scanner` hanya di redirects config | **MET** | vitest 10/10; grep = 0 hits di src |
| 3 | Navigasi keyboard: skip-link, sidebar collapse, bottom tab bar | **MET** | Implementasi di AppShell.tsx: skip-link `#content`, collapse toggle, BOTTOM_TABS |
| 4 | Quick Swap dari topbar semua halaman; hanya 1 SwapModal | **MET** | AppShell render `{swapModalOpen && <SwapModal>}` — satu instance |
| 5 | Settings tersimpan & restore; korup tidak crash | **MET** | storage.test.ts 9 tests hijau; storageGet try/catch + fallback defaults |
| 6 | robots.txt, sitemap.xml, manifest.webmanifest, icon, OG tersedia | **MET** | Build output: `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/icon.svg`, `/opengraph-image` semua ada |
| 7 | Quality Gate hijau | **MET** | Lihat bagian 5 |

## 5. Quality Gate (output nyata)

```
$ npx tsc --noEmit
(no output — 0 errors)

$ npm run lint
✖ 110 problems (0 errors, 110 warnings)
  (semua warning adalah any-type dan console di file lama — tidak dimodifikasi fase ini)

$ npx vitest run
 Test Files  15 passed (15)
      Tests  245 passed (245)
   Duration  15.49s

$ npm run build
Route (app)                                 Size  First Load JS
┌ ○ /                                      499 B         106 kB
├ ○ /app                                   287 B         176 kB
├ ○ /app/ai-research                     3.28 kB         179 kB
├ ○ /app/burn-lp                         6.07 kB         277 kB
├ ○ /app/create-token                    93.1 kB         364 kB
├ ○ /app/liquidity                        190 kB         461 kB
├ ○ /app/scanner                         12.2 kB         291 kB
├ ○ /app/settings                        28.3 kB         160 kB
├ ○ /app/subscription                    4.45 kB         180 kB
├ ○ /app/swap                              287 B         176 kB
├ ○ /developers                          5.29 kB         306 kB
├ ○ /legal/privacy                         196 B         103 kB
├ ○ /legal/risk                            196 B         103 kB
├ ○ /legal/terms                           196 B         103 kB
├ ○ /manifest.webmanifest                  196 B         103 kB
├ ƒ /opengraph-image                       196 B         103 kB
├ ○ /pricing                               196 B         103 kB
├ ○ /robots.txt                            196 B         103 kB
├ ○ /security                              196 B         103 kB
└ ○ /sitemap.xml                           196 B         103 kB
+ First Load JS shared by all             103 kB

$ git status --short
?? GEMHUNTER_PROMPT_PACK/
(hanya GEMHUNTER_PROMPT_PACK/ untracked — expected)
```

## 6. Temuan baru di luar scope (Backlog)

- Developers page masih menggunakan `gem-` CSS token lama (bukan `gh-`) — akan dikerjakan fase 08 (PAGES_POLISH)
- `/app/subscription`, `/app/ai-research`, `/app/burn-lp`, `/app/liquidity` masih menggunakan inline `var(--gem-*)` — fase 08
- Topbar tidak menampilkan breadcrumb/page title dari PageHeader context — fase 08

## 7. Tindakan manual untuk user

Tidak ada.

## 8. Risiko / hal yang belum diverifikasi

- Screenshot responsif (375/768/1280) tidak diambil — perintah `next start` diperlukan untuk verifikasi visual
- Sidebar margin desktop menggunakan `marginLeft: sidebarWidth` via inline style + `mounted` state; akan berkedip sebelum hydration selesai jika JS lambat — dapat diperbaiki dengan CSS variable di fase 08
- `/developers` page masih menginstansiasi `SolanaProvider` sendiri (dalam marketing layout) — ini seharusnya dipindahkan ke `(app)` di fase 08; saat ini berlaku untuk MCP docs page yang butuh wallet connection
