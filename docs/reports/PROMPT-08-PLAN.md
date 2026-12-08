# PROMPT 08 — PAGES POLISH — Rencana

Branch: `upgrade/pro-redesign`. Fokus: hilangkan kesan "belum selesai" (Overview, AI Research, Subscription/Pricing, Developers, Settings) + finalisasi design system (hex ERROR, TEMP classes, inline style < 25, bahasa UI English).

## Urutan kerja & file

### T1 — Overview `/app` (commit `feat(overview)`)
- `src/lib/activity.ts` (baru): log aktivitas localStorage zod, maks 20, hanya type+signature+ts.
- `src/content/overview.ts` (baru): semua teks.
- `src/components/ui/Stat.tsx` (baru): Stat label/value mono/delta.
- `src/components/app/TokenRow.tsx` (baru): baris token ringkas (skor, harga, 1h, likuiditas, tombol Swap + link scanner).
- `src/app/(app)/app/page.tsx`: rewrite — client page: Market pulse (4 Stat dari `/api/market/summary` + updated-ago / ErrorState kecil), Top opportunities (5 skor tertinggi dari `useMarketFeed`), Watchlist (`useWatchlist` + EmptyState CTA), Recent activity (dari `activity.ts`, EmptyState jujur), Your plan (`useEntitlement`, CTA View plans), Quick actions (Scan/Swap/Create/Liquidity), banner kondisional (RPC config, network mismatch, devnet).
- Panggil `logActivity` di titik sukses tx: `components/swap/SwapUI.tsx`, `features/create-token/useCreateTokenWizard.ts`, `app/burn-lp/page.tsx`.

### T2 — AI Research (commit `feat(ai-research)`)
- `src/content/ai.ts` (baru): semua string.
- `src/app/api/ai/analyze/route.ts`: ambil data pasar nyata via `fetchPairsBatch` + `normalizePairToToken` + scoring (bukan placeholder), evidence source = 'dexscreener'; tambah `quotaRemaining`/`quotaResetAt` di respons.
- `src/lib/ai/types.ts`: tambah field kuota di `AiResponse`.
- Rewrite `ai-research/page.tsx`: PageHeader + panel input, `?mint=` dari scanner, tab mode (Summary/Risk/Score explanation/Compare — Compare = tokens.compare 2 alamat), hasil terstruktur, ModeBadge, label Experimental, kuota server, 429 → Banner reset, aria-live, Copy result.

### T3 — Subscription + Pricing (commit `refactor(subscription)`)
- `src/components/subscription/PlanComparison.tsx` (baru, dipakai 2 halaman; fetch `/api/subscription/plans`).
- `src/content/subscription.ts` (baru).
- Rewrite `app/subscription/page.tsx` (status plan aktif + Banner permanen mock, tombol disabled beralasan, 0 inline style, tabel fitur ikon check/strip a11y).
- Rewrite `(marketing)/pricing/page.tsx` memakai komponen sama.

### T4 — Developers (commit `feat(developers)`)
- `src/components/ui/CodeBlock.tsx` (baru): copy, mono, scroll-x, token theme.
- `src/content/developers.ts` (baru).
- Rewrite `(marketing)/developers/page.tsx`: layout 2 kolom (nav sticky + konten), seksi Overview/Authentication/Rate limits/Tools catalogue (dari `catalogue.ts`)/Errors/Changelog; tabel kuota dari konstanta `DAILY_QUOTAS`/`MCP_DAILY_QUOTA`; verifikasi curl via `next start` lokal (bukti di laporan; bila gagal → NOT RUN + unit verifikasi route handler).

### T5 — Settings (commit `feat(settings)`)
- `app/settings/page.tsx`: link /security, versi app (dari `package.json` via `import ... from package.json`? → gunakan `process.env.npm_package_version`? Paling aman: `next.config` expose. Pakai import JSON `version`), 'Report an issue' placeholder TODO; ganti warna non-token (yellow-*) jadi Banner.

### T6 — Design system finalisasi (commit `chore(design)`)
- `scripts/check-no-raw-hex.mjs` → ERROR (exit 1). `npm run check` menambahkan `check:hex`.
- Perbaiki semua hex tersisa: error pages, not-found, RpcConfigBanner, TokenSkeleton, Panel/StatCard, ErrorBoundary (hapus warna baru), manifest (allow-hex: format PWA wajib hex).
- Hapus blok TEMP di `src/styles/globals.css` (btn-classic dsb; stats-bar/token-grid/filter-inputs dipakai TokenScanner → ganti grid Tailwind).
- Migrasi `gem-*` classes & `var(--gem-*)` → `gh-*` / `var(--gh-*)`; hapus alias `gem` di `tailwind.config.js` bila 0 pemakai.
- Inline style: 234 → < 25 (migrasi static → class; sisanya dinamis + komentar).
- `lib/dex/raydium.ts`: pesan error Indonesia → English.

### Tes baru (tiap commit)
- `activity` schema/max-20/korup; watchlist korup (storage roundtrip); PlanComparison helper matriks fitur; AI 429 → UI state helper (pure function di `lib/ai/uiState` atau di content? — pure mapper).

### Laporan
- `docs/reports/PROMPT-08-REPORT.md` + update `docs/prompt-pack/STATUS.md` (08 DONE).

## Risiko
- Build berat; perubahan banyak file → commit per tugas, tsc+vitest tiap commit.
- Hapus alias `gem` bisa mematahkan class yang luput → grep berulang.
- Vitest node env: tes komponen pakai pure helper (bukan render DOM).

## STOP-condition
Tidak ada yang diperkirakan.
