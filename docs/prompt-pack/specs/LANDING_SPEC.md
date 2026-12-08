# LANDING SPEC — halaman utama `/`

Tujuan: dalam 5 detik pengunjung paham **apa produknya, untuk siapa, dan kenapa bisa dipercaya**; dalam 1 klik masuk ke scanner. Gaya: fintech/analitik modern, palet terkunci (DESIGN_SPEC §2), tanpa efek neon.

## Aturan konten (jujur)
- Dilarang: angka pengguna/volume/TVL karangan, testimoni, logo "trusted by", "audited", "100x", "guaranteed".
- Angka hanya dari data nyata (endpoint `/api/market/summary`, di-cache) **atau** dari fakta kode (mis. "5 scan presets", "Solana mainnet + devnet"). Jika data live gagal dimuat, seksi stat disembunyikan — bukan diisi dummy.
- Mockup produk = komponen asli (`TokenRow`, `ScoreRing`, `RiskMeter`) dengan data contoh **berlabel "Sample data"**.
- Status fitur harus selaras `docs/KNOWN_LIMITATIONS.md`: subscription = "Coming soon", EVM = "Planned".

## Struktur seksi (urut)

1. **Navbar** (sticky, blur latar `--gh-surface` 80%): logo · Features · How it works · Security · Pricing · Developers · tombol **Launch App** (primary). Mobile: menu Sheet. Skip-link "Skip to content".
2. **Hero**
   - Eyebrow (badge): `Solana · Beta`
   - H1: **"Spot early Solana tokens. Read the risk before you trade."**
   - Sub (≤ 2 baris): "Real-time scanner, on-chain risk signals, and one-click swaps — non-custodial, no sign-up."
   - CTA: **Launch Scanner** (primary → `/app/scanner`) · **View how it works** (ghost → `#how-it-works`)
   - Baris kecil: "Free to use · No account · Your keys stay in your wallet"
   - Kanan/bawah: **ProductPreview** — kartu scanner berisi 4–5 `TokenRow` contoh + `ScoreRing`, label "Sample data", frame bergaya jendela dengan border & glow amber ≤ 12% di belakang.
3. **Data & integrations strip** — teks netral: "Market data: DexScreener · Routing: Jupiter · Pools: Raydium · Network: Solana". Hanya teks/wordmark, bukan logo kecuali ada izin.
4. **Live snapshot** (opsional, hanya jika `/api/market/summary` sukses): 3 `Stat` — tokens scanned (24j terakhir sesi cache), top gainer 1h (nama + %), narrative paling banyak. Cap "Updated Xs ago · DexScreener".
5. **Features** (grid 3×2, ikon lucide, judul + 1–2 baris):
   Token Scanner · Risk Signals (mint/freeze authority, holder concentration, liquidity, age) · Swap via Jupiter · Liquidity tools (Raydium CPMM) · Create SPL Token · AI Research (experimental) · Developer API / MCP (14 tools).
   Fitur experimental/planned diberi badge.
6. **How it works** (`#how-it-works`, 3 langkah bernomor): 1 Scan → 2 Inspect risk → 3 Trade or watch. Tiap langkah punya cuplikan UI kecil.
7. **Risk transparency** — judul "What our scores mean (and don't)". Dua kolom: *Apa yang dihitung* vs *Batasan* (ambil dari KNOWN_LIMITATIONS: data DexScreener bisa dimanipulasi, skor ≠ rekomendasi, tidak ada bukti lock likuiditas). Ini pembeda kredibilitas utama.
8. **Security & non-custodial** — 4 poin: kunci tidak pernah meninggalkan wallet · transaksi ditandatangani di wallet · tanpa database pengguna · kode open untuk dibaca (hanya jika repo memang publik; kalau tidak, hapus poin ini). Link ke `/security`.
9. **Pricing teaser** — kartu Free (aktif) + Starter/Pro/Elite berlabel **"Coming soon"** (ambil nama & batas dari `/api/subscription/plans`, tanpa harga jika program belum live). Link ke `/pricing`.
10. **FAQ** (accordion Radix, 6–8 butir): Apa itu Gem Hunter? · Apakah menyimpan dana saya? · Dari mana data? · Apakah skor menjamin profit? · Chain apa yang didukung? · Biaya swap? (0.5% platform fee, tampilkan jelas) · Apakah perlu wallet untuk scanner? (tidak) · Bagaimana melaporkan bug?
11. **CTA akhir**: "Start scanning in seconds" + tombol Launch Scanner.
12. **Footer**: kolom Product / Developers / Legal / Social (hanya akun yang benar-benar ada); disclaimer: *"Gem Hunter provides market data and tools, not financial advice. Crypto assets are volatile and you can lose all of your funds."* Versi app + link status.

## Teknis
- Server Components secara default; hanya interaksi kecil (accordion, mobile menu, copy) jadi client. **Tidak ada import wallet-adapter** di route group `(marketing)`.
- `next/font`, gambar via `next/image`, tanpa video autoplay. Target: **LCP < 2.0s, CLS < 0.05, JS first-load < 130 KB gz**, Lighthouse mobile Perf ≥ 90, A11y ≥ 95, SEO ≥ 95.
- SEO: `metadata` lengkap, JSON-LD `SoftwareApplication`, OG image dinamis (`opengraph-image.tsx`) memakai token warna, `sitemap.ts`, `robots.ts`.
- Responsif: 375 / 768 / 1280 / 1920; hero satu kolom di mobile dengan preview di bawah CTA.
- Animasi: fade/slide-up 160ms saat masuk viewport (IntersectionObserver), nonaktif bila reduced-motion.
- Semua teks dari `src/content/landing.ts` (bukan hardcode di JSX).

## Wireframe (desktop 1280)

```
┌──────────────────────────────────────────────────────────────┐
│ ◆ Gem Hunter   Features  How it works  Security  Pricing  Dev │ [Launch App]
├──────────────────────────────────────────────────────────────┤
│ [Solana · Beta]                         ┌──────────────────┐ │
│ Spot early Solana tokens.               │  Sample data      │ │
│ Read the risk before you trade.         │  ◉ TOKEN  84 LOW  │ │
│ Real-time scanner, on-chain risk …      │  ◉ TOKEN  71 MED  │ │
│ [Launch Scanner] [How it works]         │  ◉ TOKEN  63 HIGH │ │
│ Free · No account · Keys stay in wallet └──────────────────┘ │
├──────────────────────────────────────────────────────────────┤
│ Data: DexScreener · Jupiter · Raydium · Solana               │
│ [Stat][Stat][Stat]  (hanya jika data live tersedia)          │
│ ── Features (3×2) ──  ── How it works (1·2·3) ──             │
│ ── What scores mean | Limits ──  ── Security ──              │
│ ── Pricing teaser ──  ── FAQ ──  ── CTA ──  ── Footer ──     │
└──────────────────────────────────────────────────────────────┘
```
