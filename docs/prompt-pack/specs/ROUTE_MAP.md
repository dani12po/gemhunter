# ROUTE MAP — struktur baru

Landing page menjadi halaman utama (`/`). dApp pindah ke prefix `/app`. API route **tidak berubah path** (dokumentasi MCP/endpoint tetap valid).

```
src/app/
├─ layout.tsx                      # <html>, font, ThemeColor, metadata dasar — TANPA wallet provider
├─ (marketing)/                    # publik, ringan, tanpa wallet adapter
│  ├─ layout.tsx                   # MarketingNav + Footer
│  ├─ page.tsx                     # "/"  → LANDING
│  ├─ pricing/page.tsx             # "/pricing"
│  ├─ developers/page.tsx          # "/developers" (MCP/API docs; pindahan dari /developer)
│  ├─ security/page.tsx            # "/security" (model keamanan, non-custodial, risiko)
│  └─ legal/{terms,privacy,risk}/page.tsx
├─ (app)/app/                      # dApp — dibungkus wallet provider + AppShell
│  ├─ layout.tsx                   # <SolanaProvider><QueryProvider><AppShell>
│  ├─ page.tsx                     # "/app"            Overview (data nyata)
│  ├─ scanner/page.tsx             # "/app/scanner"    (dulu /dashboard/scanner)
│  ├─ swap/page.tsx                # "/app/swap"       (baru; modal Quick Swap tetap ada)
│  ├─ create-token/page.tsx        # "/app/create-token"
│  ├─ liquidity/page.tsx           # "/app/liquidity"
│  ├─ burn-lp/page.tsx             # "/app/burn-lp"    (dulu /burn-liquidity)
│  ├─ ai-research/page.tsx         # "/app/ai-research"
│  ├─ subscription/page.tsx        # "/app/subscription"
│  ├─ settings/page.tsx            # "/app/settings"
│  ├─ loading.tsx · error.tsx · not-found.tsx
├─ api/…                           # TETAP (jupiter, upload, ai, mcp, subscription, + baru: market, health, auth)
├─ not-found.tsx · error.tsx · global-error.tsx
├─ robots.ts · sitemap.ts · manifest.ts · opengraph-image.tsx · icon.svg
```

## Redirect lama → baru (permanent 308 di `next.config.js` `redirects()`)

| Lama | Baru |
|---|---|
| `/dashboard/scanner` | `/app/scanner` |
| `/create-token` | `/app/create-token` |
| `/liquidity` | `/app/liquidity` |
| `/burn-liquidity` | `/app/burn-lp` |
| `/ai-research` | `/app/ai-research` |
| `/subscription` | `/app/subscription` |
| `/developer` | `/developers` |
| `/settings` | `/app/settings` |

(`/` sebelumnya Overview → sekarang landing; Overview ada di `/app`.)

## Prinsip

1. **Wallet provider hanya di `(app)`** → landing bebas bundle wallet-adapter (LCP cepat, JS kecil).
2. Satu `AppShell` untuk semua halaman app; halaman tidak boleh memasang `Header`/`Sidebar` sendiri.
3. Kontrol khusus scanner (mode, preset, filter) ada di **toolbar halaman scanner**, bukan header global.
4. CTA landing "Launch App" → `/app/scanner` (bukan `/app`), karena scanner publik tanpa wallet adalah pintu masuk terbaik.
5. Setiap route punya `metadata` (title, description, canonical, OG).
