# PROMPT 10 — QA, AKSESIBILITAS, PERFORMA & RELEASE GATE

> Baca dulu: `00_MASTER_ORCHESTRATOR.md`, seluruh laporan `docs/reports/PROMPT-01…09-REPORT.md`, `docs/prompt-pack/STATUS.md`, `00_AUDIT_REPORT.md`.
> Peran fase ini: **verifikator independen**. Kamu tidak membangun fitur baru; kamu mencari bukti bahwa klaim fase sebelumnya benar, memperbaiki cacat kecil, dan memberi verdict jujur.

## Tujuan
Memastikan hasil akhir benar-benar profesional: fungsional, aman, cepat, aksesibel, konsisten, terdokumentasi — dan memberi keputusan rilis yang tidak dibesar-besarkan.

## Tugas

### T1 — Audit ulang dari nol
- Hapus `node_modules`, `.next`; `npm ci`; jalankan gerbang penuh; simpan output di `docs/reports/PROMPT-10-GATES.txt`.
- Telusuri ulang **setiap ID temuan** di `00_AUDIT_REPORT.md` (GH-S01…S13, F01…F18, D01…D10). Buat matriks di laporan: ID → status (FIXED / PARTIAL / OPEN / WONT-FIX) → **bukti** (commit, tes, screenshot). Temuan yang diklaim fixed tanpa bukti = OPEN.
- Cari regresi/temuan baru: `grep` pola berbahaya (`dangerouslySetInnerHTML`, `eval`, `new Function`, `innerHTML`, `target="_blank"` tanpa `rel`, `localStorage` tanpa try/catch, `any`, `@ts-ignore`, `eslint-disable`, `console.`), jalankan skrip `scan-secrets`. Laporkan jumlah vs baseline (`any` awal 65).

### T2 — Tes otomatis
- **Unit/integrasi**: pastikan coverage lib kritis (scoring, narrative, fee, auth, storage, format, errors) ≥ 85% baris; laporkan angka nyata (`vitest --coverage`). Tambah tes untuk celah yang kamu temukan (bukan tes kosmetik).
- **E2E (Playwright)** `e2e/`, dengan **jaringan dimock** (`page.route`) agar deterministik:
  1. Landing → klik *Launch Scanner* → `/app/scanner` memuat tabel dari `/api/market/new` mock **tanpa wallet**.
  2. Filter & sort bekerja; buka detail token; tambah ke watchlist; reload → watchlist tetap.
  3. Redirect lama (`/dashboard/scanner`, `/burn-liquidity`, …) → 308 ke tujuan.
  4. Quick Swap terbuka dari topbar di 3 halaman; tanpa wallet → tombol Connect (bukan crash).
  5. API: challenge→session dengan keypair uji, wallet lain ditolak; upload tanpa sesi 401.
  6. Halaman 404 dan error boundary tampil benar.
  7. Mobile (375): bottom tab bar, tidak ada overflow horizontal di semua route.
- **Aksesibilitas**: `@axe-core/playwright` pada semua route publik & app; **0 pelanggaran serious/critical**; uji manual keyboard (Tab/Shift+Tab/Esc di dialog & sheet), zoom 200%, `prefers-reduced-motion`.
- **Visual**: screenshot semua route di 375/768/1280/1920 → `docs/reports/screens/10/`; review manual terhadap `DESIGN_SPEC` (checklist di bawah).

### T3 — Performa
- Lighthouse (mobile & desktop) untuk `/`, `/pricing`, `/developers`, `/app/scanner`. Target: landing Perf ≥ 90 / A11y ≥ 95 / BP ≥ 95 / SEO ≥ 95; `/app/scanner` Perf ≥ 80 (mobile), A11y ≥ 95. Tempel skor nyata & metrik (LCP, CLS, TBT).
- `next build` output: ukuran First Load JS tiap route; marketing tanpa chunk wallet-adapter (bukti). Catat perbandingan dengan baseline fase 03.
- Cek memori/CPU polling: scanner terbuka 10 menit tidak menambah jumlah request di luar interval; tab hidden → 0 request (bukti dari log jaringan Playwright).

### T4 — Checklist desain (centang dengan bukti screenshot)
- [ ] Hanya token warna `--gh-*`; `check-no-raw-hex` & `check-contrast` hijau
- [ ] Inter + JetBrains Mono; tidak ada font lama
- [ ] Tidak ada ikon unicode/emoji di UI; semua ikon lucide
- [ ] Satu komponen Button; tidak ada `btn-classic`
- [ ] Teks minimum 12px; tidak ada `#777` untuk teks bermakna
- [ ] Setiap halaman: PageHeader, state loading/empty/error
- [ ] Angka tabular & rata kanan; perubahan harga memakai ikon + tanda + warna
- [ ] Skor/risiko selalu disertai teks
- [ ] Sidebar/topbar/bottom bar konsisten; tidak ada tumpang tindih
- [ ] Landing: 12 seksi, tanpa klaim karangan, disclaimer ada
- [ ] Wallet modal & tombol ter-restyle konsisten
- [ ] Reduced motion dihormati

### T5 — Dokumentasi & kebersihan
- Perbarui `README.md` (fitur & status **jujur**, quick start yang diuji dari nol, screenshot nyata, struktur route baru, env tabel), `docs/CHANGELOG.md` (rilis ini), `docs/KNOWN_LIMITATIONS.md` (hapus yang sudah selesai, tambah yang baru), `docs/IMPLEMENTATION_STATUS.md`, `docs/ARCHITECTURE.md` (route group, AppShell, data layer).
- Pastikan tidak ada tautan mati di docs (skrip cek tautan relatif).
- Jalankan `npm audit` final → angka nyata di README/KNOWN_LIMITATIONS.
- Repo bersih: tidak ada file sementara, `TEMP(` tersisa = 0 (`grep`), `docs/prompt-pack` dikecualikan dari build.

### T6 — Verdict rilis
Tulis `docs/FINAL_RELEASE_REPORT.md` baru (arsipkan yang lama jika belum). Format:
- **Verdict**: `READY FOR PUBLIC BETA` / `READY FOR INTERNAL BETA ONLY` / `NOT READY` — dengan alasan satu paragraf.
- Blocker (jika ada) dengan pemilik & langkah; risiko yang diterima (tertulis, bukan diam-diam).
- Hal yang **tidak** terverifikasi (mis. fee on-chain mainnet, Redis, subscription program) — eksplisit.
- Daftar tindakan manual user sebelum go-live: rotate secret, set env produksi, domain/HTTPS, RPC berbayar, tinjauan hukum draf legal, kanal laporan keamanan, akun Pinata/Jupiter, uji transaksi kecil di mainnet oleh user.
- Prinsip: **lebih baik "NOT READY" yang benar daripada "READY" yang dibesar-besarkan** (R3, R10).

## Larangan
- ❌ Menurunkan target atau menghapus tes agar hijau. ❌ Menandai MET tanpa bukti terlampir. ❌ Menambah fitur. ❌ Menyembunyikan skor Lighthouse/axe yang buruk.

## Acceptance Criteria
1. `PROMPT-10-GATES.txt` memuat output nyata tsc/lint/test(+coverage)/build/e2e/axe/audit.
2. Matriks temuan lengkap untuk **semua** ID audit dengan bukti.
3. E2E 7 skenario hijau; axe 0 serious/critical di semua route; Lighthouse sesuai target atau `NOT MET` dengan rencana.
4. Checklist desain terisi dengan tautan screenshot.
5. `FINAL_RELEASE_REPORT.md` baru dengan verdict jujur & tindakan manual user.
6. `docs/prompt-pack/STATUS.md`: seluruh fase 01–10 berstatus DONE/PARTIAL dengan hash commit.

## Output
`docs/reports/PROMPT-10-REPORT.md`, `PROMPT-10-GATES.txt`, `docs/FINAL_RELEASE_REPORT.md`, screenshot.
