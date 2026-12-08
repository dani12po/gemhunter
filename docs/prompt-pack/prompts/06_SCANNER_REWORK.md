# PROMPT 06 — SCANNER: DATA LAYER, SCORING, UI

> Baca dulu: `00_MASTER_ORCHESTRATOR.md`, `specs/DESIGN_SPEC.md §6, §9`, `00_AUDIT_REPORT.md` (GH-F02…F07, S11, D06) dan `docs/SCANNER.md`, `docs/SECURITY_ENGINE.md`.
> Baca penuh sebelum mengubah: `src/hooks/useScanner.ts` (457 baris), `src/components/scanner/*`, `src/lib/scoring.ts`, `src/lib/scanner/riskAnalyzer.ts`, `src/lib/dex/index.ts`, `src/lib/format.ts`, `src/lib/types.ts`, tes `scoring.test.ts`, `riskAnalyzer.test.ts`, `normalizeMarketData.test.ts`.
> Prasyarat: Prompt 01–05.

## Tujuan
Scanner menjadi **produk utama yang publik (tanpa wallet), cepat, adil terhadap rate-limit, dan skornya benar**. UI bergaya tabel analitik profesional dengan mode kartu di mobile.

## Tugas

### T1 — Perbaiki bug skor lebih dulu, dengan tes (GH-F02, F03)
Tulis tes **gagal dulu**, lalu perbaiki:
1. Market cap tak diketahui (`0`/`null`/`undefined`) **tidak boleh** mendapat poin "mcap rendah" di `hitungSkor` maupun `hitungGemScore`; mcap unknown = 0 poin (dan tampil "—" di UI).
2. `ageHours` `0`/`null`/`NaN` ditangani eksplisit (`Number.isFinite`), bukan `|| 999`. Umur tak diketahui = tanpa bonus & flag "age unknown".
3. Semua pembagian dijaga dari pembagi 0/NaN; hasil selalu integer 0–100.
4. Narrative: **satu** util `src/lib/narrative.ts` (`classifyNarrative(token): { id, label } `) berbasis **kata utuh** (tokenisasi `\b`, daftar kata kunci per narrative, bobot nama > simbol, ambang minimal; default `Uncategorized`, bukan "New Token"). Hapus 3 salinan lama. Tes: "Rain" ≠ AI, "Education" ≠ Meme, "Aiden" ≠ AI, "AI Agent Protocol" = AI, "PEPE" = Meme.
5. Pertahankan tes lama yang valid; jika nilai harapan berubah karena bug ditutup, ubah **dengan komentar alasan** di diff dan laporan (R10 — bukan melonggarkan).

### T2 — Lapisan data server (GH-F05, F06)
- Route handler `GET /api/market/new` (+ `?mode=latest|boosted|both`), `GET /api/market/token/[address]`, `GET /api/market/summary` di `src/app/api/market/…`. Semua: validasi zod, `Cache-Control: s-maxage=10, stale-while-revalidate=30` (cache edge/CDN) — **hapus cache-buster `?t=`**, rate-limit (helper fase 01), timeout 8s, retry 1× dengan jitter untuk 5xx/429, circuit breaker sederhana (memakai pola yang sudah ada di `chain/solana`), respons memuat `{ data, updatedAt, source, stale }`.
- Gunakan endpoint DexScreener yang mendukung **banyak alamat per request** (cek dokumentasi resmi sekarang; batas biasanya 30) untuk menghilangkan N+1. Batch + dedupe + cache per alamat (LRU 5 menit).
- Hapus `API_PUMPFUN_GRADUATED` dan semua UI "pump.fun graduated" yang tidak punya sumber data berbeda; jika ada deteksi nyata (mis. `dexId`/`labels` pair), implementasikan sebagai **filter berbasis data pair**, bukan nama palsu.
- `getMarketSummary()` (dipakai landing fase 05 & Overview fase 08): tokens scanned (jumlah unik dalam cache), top gainer 1h, narrative teratas; kembalikan `null` jika data kosong/stale > 5 menit.
- Browser **tidak** memanggil DexScreener langsung lagi. Periksa `connect-src` CSP (akan diperketat fase 09).

### T3 — Client data hook (menggantikan polling manual)
`useScanner` dipecah: `useMarketFeed` (React Query: `refetchInterval` 15–20 dtk, **pause saat tab hidden**, `refetchOnWindowFocus`, backoff saat error/429, `placeholderData` agar tidak berkedip), `useScannerFilters` (state + persist), `useWatchlist`, `useGemAlerts`.
- **Tanpa wallet gate** (GH-F04): scanner terbuka untuk semua. Wallet hanya diperlukan untuk tombol Swap.
- `localStorage` via `src/lib/storage.ts` (fase 04) dengan skema zod + versi + migrasi dari key lama `scanner_filter` & `scanner_persisted_tokens` (R7). Batasi 100 token, tulis ter-debounce (≥ 2 dtk), try/catch (quota penuh).
- Notifikasi gem: hanya jika user mengaktifkannya di Settings (gesture); satu notifikasi per token per sesi; tidak spam (maks 3/menit).
- Race tumpang-tindih scan (SEC-20): `AbortController` per siklus + guard `inFlight`.
- `exportCSV`: **sanitasi formula injection** (awali sel yang diawali `= + - @ \t \r` dengan `'`), quote benar, BOM UTF-8, nama file ber-tanggal (SEC-11). Tes.

### T4 — Risk (GH-F07) — jujur, bukan lebih rumit
- `top10HolderPercent`: hitung dari **10** akun terbesar, **kecualikan** akun yang dimiliki program/pool (owner = Raydium/Orca/Meteora/Pump program, atau token account yang di-owner PDA yang diketahui, atau `address` pair/vault dari DexScreener) bila dapat ditentukan; jika tidak dapat → tampilkan nilai dengan label "includes pool/vault (est.)". Hindari pembagian integer (pakai `Number` hati-hati atau BigInt dengan skala 10⁴).
- Hapus konstanta "+20 poin lock" dari skor; ganti dengan flag eksplisit "Liquidity lock: unknown" (tidak memengaruhi skor, tampil sebagai peringatan). Jelaskan di `docs/SCANNER.md`.
- Pemanggilan RPC risk hanya saat user membuka detail token (lazy), di-cache per mint 5 menit, dengan batas konkurensi 3.

### T5 — UI scanner profesional (pakai komponen fase 03)
`/app/scanner`:
- **Toolbar**: pencarian (nama/simbol/CA — validasi alamat base58 menampilkan inline error, bukan alert), segmented `Latest / Boosted / Both`, preset (Gem/Safe/Degen/Narrative/Custom) sebagai Tabs, tombol Filters (Sheet di mobile), Refresh (dengan indikator "Updated 12s ago · DexScreener"), Export CSV, toggle tampilan Table/Cards.
- **Ringkasan**: 4 `Stat` (Tokens, Gems, Boosted, Top narrative) dari data nyata yang sedang tampil.
- **Tabel** (desktop): kolom Token (avatar+nama+simbol+AddressChip), Price, 5m/1h/24h (▲▼ + tanda), Liquidity, Vol 24h, MCap, Age, Txns (buy/sell bar), Score (`ScoreRing`), Risk (`RiskMeter` + teks), Aksi (Watch ★, Swap, Open). Sort per kolom, sticky header, virtualisasi (`@tanstack/react-virtual`) bila > 100 baris, hover/selected jelas.
- **Kartu** (mobile & opsi): hierarki jelas — nama & skor di atas, 3 metrik kunci, badge risiko, satu aksi utama (Swap) + menu "…".
- **Detail token** (Sheet kanan/bottom): ringkasan skor dengan *alasan* (breakdown komponen skor), flag risiko (mint/freeze authority, holder, liquidity, age, social), tautan eksternal (DexScreener, Solscan via `TxLink`/explorer helper, situs/sosmed), tombol Swap & Watch, disclaimer "Not financial advice".
- **State**: skeleton menyerupai tabel, EmptyState berguna ("No tokens match your filters — Reset filters"), ErrorState dengan retry & info stale ("Showing cached data from 2m ago").
- **Watchlist** (localStorage, hingga 50): halaman/tab "Watchlist" di scanner; dipakai Overview fase 08.
- Semua teks via `src/content/scanner.ts`; semua angka via `format.ts`; tanpa hex/inline style.

### T6 — Dokumentasi
Perbarui `docs/SCANNER.md` (rumus skor, asumsi, batasan data, cara cache bekerja), `docs/API_REFERENCE.md` (route market).

## Larangan
- ❌ Jangan memanggil DexScreener dari browser. ❌ Jangan menyembunyikan ketidakpastian data (selalu tampil sumber & waktu). ❌ Jangan mengklaim skor sebagai prediksi/rekomendasi. ❌ Jangan menambah data "smart money"/holder yang tidak ada sumbernya. ❌ Jangan mengubah `src/lib/chain/*`.

## Acceptance Criteria
1. Tes baru hijau: mcap unknown tak dapat poin; age 0/NaN; narrative kata-utuh (≥ 12 kasus); CSV injection; migrasi `localStorage` lama → baru; storage korup tidak crash; `/api/market/*` validasi, cache header, rate-limit, error shape.
2. Scanner **dapat dipakai tanpa wallet** (tes e2e fase 10 / verifikasi manual terdokumentasi).
3. Jumlah request upstream per siklus polling berkurang: ukur sebelum vs sesudah (mis. 1 + ⌈N/30⌉ vs 1 + N) dan tempel angka. Tidak ada `?t=` cache-buster (`grep`).
4. Tab hidden → polling berhenti (tes dengan fake timers / `document.visibilityState`).
5. Screenshot tabel desktop & kartu mobile (375) di `docs/reports/screens/06/` — tanpa overflow, angka rata kanan, kontras lulus `check-contrast`.
6. `grep -rn "api.dexscreener.com" src` → hanya di server (`lib/dex`, `app/api/market`).
7. Quality Gate hijau.

## Output
`docs/reports/PROMPT-06-REPORT.md` (sertakan angka request sebelum/sesudah, daftar tes baru, screenshot).
