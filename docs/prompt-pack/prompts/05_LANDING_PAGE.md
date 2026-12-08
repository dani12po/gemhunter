# PROMPT 05 — LANDING PAGE UTAMA (`/`)

> Baca dulu: `00_MASTER_ORCHESTRATOR.md` (terutama R3 "jangan mengarang"), `specs/LANDING_SPEC.md` (SELURUHNYA), `specs/DESIGN_SPEC.md`, `00_AUDIT_REPORT.md` (GH-F10, D07, F17).
> Prasyarat: Prompt 01–04 selesai (route group marketing & komponen UI ada).

## Tujuan
Membangun halaman utama profesional yang menjelaskan produk dan mengarahkan ke dApp, sepenuhnya mengikuti `LANDING_SPEC.md`: jujur, cepat, aksesibel, palet terkunci.

## Tugas

### T1 — Konten terpusat
`src/content/landing.ts` (typed): semua teks hero, fitur, langkah, FAQ, batasan skor, disclaimer, tautan footer. Ambil nama/batas plan dari sumber kode (`lib/subscription` / `/api/subscription/plans`) — **jangan** menulis harga. Status fitur (implemented/experimental/planned) diambil dari satu objek `FEATURE_STATUS` yang juga dipakai README-generator bila ada; selaraskan dengan `docs/KNOWN_LIMITATIONS.md`.

### T2 — Komponen marketing (`src/components/marketing/`)
`MarketingNav` (sticky, mobile Sheet, skip-link), `Hero`, `ProductPreview`, `IntegrationStrip`, `LiveSnapshot`, `FeatureGrid`, `HowItWorks`, `RiskTransparency`, `SecuritySection`, `PricingTeaser`, `Faq` (Radix Accordion), `FinalCta`, `Footer`, `Reveal` (IntersectionObserver, hormati reduced-motion).
- Server Component kecuali yang butuh interaksi (`'use client'` seminimal mungkin).
- `ProductPreview`: gunakan `TokenRow`/`ScoreRing`/`RiskMeter` nyata dengan **data contoh statis berlabel "Sample data"** (nama token fiktif jelas, mis. "SAMPLE"; jangan memakai nama token nyata). Data contoh di `src/content/sample-tokens.ts`.
- `LiveSnapshot`: Server Component yang memanggil fungsi server `getMarketSummary()` (dibuat di fase 06; **sekarang** buat stub yang mengembalikan `null`). Jika `null`/error → seksi **tidak dirender**. Tidak ada angka dummy.
- Logo: wordmark + simbol SVG buatan sendiri (`src/components/brand/Logo.tsx`), bukan logo pihak ketiga.

### T3 — Halaman
- `(marketing)/page.tsx` merakit seksi sesuai urutan LANDING_SPEC. Hero CTA utama → `/app/scanner`. Navbar CTA "Launch App" → `/app/scanner`.
- Halaman pendukung ringkas tapi nyata (bukan placeholder kosong):
  - `/pricing`: tabel plan dari kode, status "Coming soon" untuk berbayar, perbandingan batas (AI quota 3/20/100/400, MCP quota 10/100/1000/5000 — **ambil dari konstanta kode**, jangan hardcode ulang), FAQ penagihan jujur ("program on-chain belum live").
  - `/security`: model non-custodial, apa yang disimpan/tidak (tanpa database), header keamanan, cara melapor kerentanan (gunakan email/kanal yang diberikan user; jika belum ada → tanya, jangan mengarang alamat email), ringkasan `docs/THREAT_MODEL.md`.
  - `/legal/{terms,privacy,risk}`: **draf** dengan banner "Draft — review by counsel before launch" (jangan mengklaim ini nasihat hukum; tulis isi wajar berbasis fakta produk: tanpa akun, localStorage lokal, third-party: DexScreener, Jupiter, RPC, Pinata). Tandai sebagai TODO user untuk ditinjau.
  - `/developers`: pindahan halaman Developer (dirapikan fase 08), sementara tetap berfungsi.
- JSON-LD `SoftwareApplication` (tanpa `aggregateRating`/`offers` palsu), OG image dinamis via `opengraph-image.tsx` (token warna; teks judul + tagline), `sitemap.ts` menyertakan route marketing.

### T4 — Performa & aksesibilitas (anggaran)
- Target (build produksi lokal, Lighthouse mobile): Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95; LCP < 2.0 s, CLS < 0.05, TBT < 150 ms; First Load JS `/` < 130 KB gz.
- Tanpa gambar bitmap besar; mockup dibuat dari komponen/SVG. Font hanya `Inter` + `JetBrains Mono` subset latin.
- Heading berurutan (satu `h1`), landmark (`header/main/footer/nav`), fokus terlihat, kontras sesuai spec, `lang="en"`, teks alternatif bermakna, tidak ada konten hanya-warna.

### T5 — Tes
- Tes komponen: `Faq` (buka/tutup keyboard), `MarketingNav` (menu mobile), `LiveSnapshot` tidak dirender saat data `null`.
- Tes konten: tidak ada kata terlarang di `src/content/**` (`100x`, `moon`, `guaranteed`, `risk-free`, `audited`, `trusted by`) — tes regex.
- Playwright smoke (siapkan di fase 10, sekarang cukup script manual): `/` → klik Launch → URL `/app/scanner`.

## Larangan
- ❌ Angka/testimoni/logo partner/“audited” karangan. ❌ Hero video/animasi loop. ❌ Gradien pelangi/neon, glow > 12%. ❌ Import `@solana/*` di route marketing. ❌ Menyebut fitur experimental/planned sebagai siap pakai. ❌ Menyalin copy dari situs lain.

## Acceptance Criteria
1. Semua 12 seksi LANDING_SPEC ada dan sesuai urutan; 375/768/1280/1920 tanpa overflow horizontal (screenshot di `docs/reports/screens/05/`).
2. Lighthouse (4 kategori) memenuhi target; tempel skor & metrik; jika ada target tak tercapai → `NOT MET` + rencana.
3. `grep -rn "wallet-adapter" src/app/(marketing) src/components/marketing` → 0.
4. Tes konten kata terlarang hijau; tidak ada hex mentah di komponen marketing (`check-no-raw-hex`).
5. Semua tautan internal valid (skrip crawl kecil atau tes: ambil semua `href` internal di halaman marketing → 200/308).
6. Disclaimer risiko tampil di footer & seksi risk; status fitur selaras KNOWN_LIMITATIONS.
7. Quality Gate hijau.

## Output
`docs/reports/PROMPT-05-REPORT.md`, screenshot 4 viewport, skor Lighthouse, daftar teks legal yang perlu ditinjau user.
