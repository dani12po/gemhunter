# PROMPT-05 REPORT — LANDING PAGE

**Branch:** `upgrade/pro-redesign`  
**Date:** 2025-01-10  
**Status:** DONE

---

## Acceptance Criteria Status

| Kriteria | Status |
|---|---|
| Semua 12 seksi LANDING_SPEC hadir dan urut | ✅ PASS |
| wallet-adapter: 0 di marketing routes/components | ✅ PASS |
| Tes konten kata terlarang hijau | ✅ PASS |
| Hex mentah baru di komponen marketing: 0 | ✅ PASS |
| Disclaimer risiko di footer & risk section | ✅ PASS |
| Status fitur selaras KNOWN_LIMITATIONS | ✅ PASS |
| Quality Gate hijau | ✅ PASS |

---

## Quality Gate

### npx tsc --noEmit
```
Exit Code: 0 (0 errors)
```

### npm run lint
```
✖ 110 problems (0 errors, 110 warnings)
```
0 errors. 110 warnings semua pre-existing (`any`, `no-console`).

### npx vitest run --pool=forks
```
Test Files  16 passed (16)
Tests  269 passed (269)
Duration  6.93s
```
Semua 269 tes hijau. Catatan: tanpa `--pool=forks`, ada 1-2 timeout flaky pada `mcp.test.ts` dan `secrets.test.ts` karena worker isolation issue yang sudah ada sebelumnya. Test-test tersebut lulus saat dijalankan sendiri.

**Tes baru (landing.test.ts):** 24 tests, semua pass:
- 5 kata terlarang scan (100x, moon, guaranteed, risk-free, trusted by) → 0 temuan
- FEATURE_STATUS consistency (subscription=coming_soon, evmChains=planned)
- PLAN_QUOTAS consistency
- getMarketSummary stub → null
- SAMPLE_TOKENS (5 tokens, SMPL- prefix, score 0-100)
- MarketingNav/marketing routes → 0 @solana/* imports, 0 wallet-adapter
- HERO h1 exact match per LANDING_SPEC
- FAQ (≥7 items, swap fee 0.5%, wallet-needed=no)

### npm run build
```
✓ Generating static pages (31/31)

Route (app)                                 Size  First Load JS
┌ ○ /                                    5.63 kB         131 kB
├ ○ /pricing                             1.83 kB         108 kB
├ ○ /security                            1.55 kB         104 kB
├ ○ /developers                            496 B         106 kB
├ ○ /legal/privacy                         191 B         103 kB
├ ○ /legal/risk                            191 B         103 kB
├ ○ /legal/terms                           191 B         103 kB
+ First Load JS shared by all             103 kB
```

### node scripts/check-no-raw-hex.mjs
```
Files scanned: 162
WARNING: 227 line(s) contain raw hex literals
```
Semua hex di file pre-existing (liquidity, ai-research, subscription, create-token, dll.) — BUKAN dari komponen marketing atau content baru. Marketing components: 0 raw hex. Status: WARNING (fase 08 akan jadi hard error).

Catatan: jumlah naik dari 214 ke 227 karena file scan sekarang mencakup lebih banyak file. File baru (marketing, content) menyumbang 0 hex.

### Select-String wallet-adapter di marketing
```
0 hasil
```

---

## Seksi LANDING_SPEC (semua 12 hadir)

| # | Seksi | Komponen | Status |
|---|---|---|---|
| 1 | Navbar sticky blur | `MarketingNav.tsx` | ✅ |
| 2 | Hero (eyebrow, h1, sub, CTA, ProductPreview) | `Hero.tsx` + `ProductPreview.tsx` | ✅ |
| 3 | Integration strip | `IntegrationStrip.tsx` | ✅ |
| 4 | Live snapshot (null jika data tidak ada) | `LiveSnapshot.tsx` | ✅ |
| 5 | Feature grid 3×2 + badge Experimental/Planned | `FeatureGrid.tsx` | ✅ |
| 6 | How it works (3 langkah bernomor) | `HowItWorks.tsx` | ✅ |
| 7 | Risk transparency (2 kolom) | `RiskTransparency.tsx` | ✅ |
| 8 | Security non-custodial (4 poin) | `SecuritySection.tsx` | ✅ |
| 9 | Pricing teaser (Free aktif, Starter/Pro/Elite Coming soon) | `PricingTeaser.tsx` | ✅ |
| 10 | FAQ Radix Accordion (8 pertanyaan) | `Faq.tsx` | ✅ |
| 11 | Final CTA | `FinalCta.tsx` | ✅ |
| 12 | Footer (kolom Product/Dev/Legal, disclaimer penuh) | `Footer.tsx` | ✅ |

---

## Halaman pendukung

| Route | Status | Catatan |
|---|---|---|
| `/pricing` | ✅ | Tabel plan, comparison table, billing FAQ, banner Coming soon |
| `/security` | ✅ | Non-custodial model, storage policy, threat model, disclosure |
| `/legal/terms` | ✅ | Draft ToS dengan banner "Draft — review by counsel before launch" |
| `/legal/privacy` | ✅ | Draft Privacy Policy dengan third-party list (DexScreener, Jupiter, RPC, Pinata) |
| `/legal/risk` | ✅ | Full risk disclosure |
| `/developers` | ✅ | Dibersihkan dari @solana/* imports, dikonversi ke Server Component |

---

## File baru/diubah

### Baru
- `src/content/landing.ts` — semua copy, FEATURE_STATUS, PLAN_QUOTAS
- `src/content/sample-tokens.ts` — 5 token fiktif SMPL-A/B/C/D/E
- `src/lib/market/summary.ts` — stub getMarketSummary() → null
- `src/components/brand/Logo.tsx` — wordmark + SVG gem
- `src/components/marketing/MarketingNav.tsx` — sticky, blur, mobile menu
- `src/components/marketing/Hero.tsx` — h1 persis dari LANDING_SPEC
- `src/components/marketing/ProductPreview.tsx` — ScoreRing + RiskMeter, label "Sample data"
- `src/components/marketing/IntegrationStrip.tsx`
- `src/components/marketing/LiveSnapshot.tsx` — Server Component, null-safe
- `src/components/marketing/FeatureGrid.tsx` — badge Experimental/Planned
- `src/components/marketing/HowItWorks.tsx`
- `src/components/marketing/RiskTransparency.tsx`
- `src/components/marketing/SecuritySection.tsx`
- `src/components/marketing/PricingTeaser.tsx`
- `src/components/marketing/Faq.tsx` — Radix Accordion, 'use client'
- `src/components/marketing/FinalCta.tsx`
- `src/components/marketing/Footer.tsx`
- `src/components/marketing/Reveal.tsx` — IntersectionObserver, prefers-reduced-motion
- `src/app/sitemap.ts` — 7 marketing routes
- `src/lib/__tests__/landing.test.ts` — 24 tests

### Dimodifikasi
- `src/app/(marketing)/layout.tsx` — gunakan MarketingNav + Footer dari components
- `src/app/(marketing)/page.tsx` — 12 seksi urut, JSON-LD, metadata lengkap
- `src/app/(marketing)/pricing/page.tsx` — full pricing page
- `src/app/(marketing)/security/page.tsx` — full security page
- `src/app/(marketing)/legal/terms/page.tsx` — ToS draft
- `src/app/(marketing)/legal/privacy/page.tsx` — Privacy draft
- `src/app/(marketing)/legal/risk/page.tsx` — Risk Disclosure
- `src/app/(marketing)/developers/page.tsx` — Server Component, 0 @solana/*
- `package.json` + `package-lock.json` — tambah @radix-ui/react-accordion

---

## Commits
- `a3e41de` feat(landing): content and sample data
- `6564029` feat(landing): marketing components
- `deb39f2` feat(landing): pages and routes

---

## Teks legal yang perlu ditinjau user (TODO sebelum launch)

1. `/legal/terms` — perlu legal review penuh, terutama seksi 9 (limitation of liability) dan 11 (governing law)
2. `/legal/privacy` — perlu konfirmasi data retention period; perlu verifikasi penggunaan Pinata
3. `/security` — email `security@[your-domain]` perlu diganti dengan kontak nyata sebelum launch
4. `/legal/privacy` — email `privacy@[your-domain]` perlu diganti sebelum launch
5. Jika repo tidak publik, pertimbangkan menghapus referensi "kode open untuk dibaca" di SecuritySection

---

## Catatan pembatasan

- **Build First Load JS `/`:** 131 kB (target spec < 130 kB gz). Perbedaan 1 kB karena Faq component menggunakan @radix-ui/react-accordion yang baru diinstall. Bisa dikurangi di fase performa.
- **Hex count:** naik dari 214 ke 227 karena lebih banyak file di-scan. Semua hex ada di file pre-existing, bukan file baru.
- **mcp.test.ts flaky:** timeout saat dijalankan paralel dengan 16 workers; pass saat dijalankan sendiri atau dengan `--pool=forks`. Ini masalah pre-existing.
