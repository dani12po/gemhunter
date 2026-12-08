# PROMPT 08 — PAGES POLISH (Overview, AI Research, Subscription, Developers, Settings)

> Baca dulu: `00_MASTER_ORCHESTRATOR.md`, `specs/DESIGN_SPEC.md`, `00_AUDIT_REPORT.md` (GH-F10, D04, D08), `docs/AI_ARCHITECTURE.md`, `docs/SUBSCRIPTION.md`, `docs/MCP_API.md`.
> **Baca PENUH sebelum mengubah**: `src/app/(app)/app/page.tsx` (Overview lama), `ai-research/page.tsx` (370 baris), `subscription/page.tsx` (445 baris, 52 inline style), `(marketing)/developers/page.tsx` (354 baris), `src/hooks/useEntitlement.ts`, `src/app/api/ai/analyze/route.ts`, `src/app/api/subscription/plans/route.ts`, `src/lib/mcp/catalogue.ts`.
> Prasyarat: Prompt 01–07.

## Tujuan
Menghapus semua kesan "belum selesai": tidak ada placeholder "—", "coming soon" kosong, atau halaman bergaya lama. Setelah fase ini, `check-no-raw-hex` menjadi **error**.

## Tugas

### T1 — Overview `/app` (data nyata)
Susun dengan `PageHeader` + grid kartu:
1. **Market pulse**: 4 `Stat` dari `/api/market/summary` (tokens tracked, top gainer 1h, top narrative, jumlah gem tinggi) + "Updated Xs ago". Gagal → ErrorState kecil, bukan "—".
2. **Top opportunities**: 5 token skor tertinggi (`TokenRow` ringkas, tombol ke scanner/detail).
3. **Watchlist**: dari `useWatchlist` (fase 06); kosong → EmptyState dengan CTA "Open scanner".
4. **Recent activity**: transaksi swap/create/burn sesi ini dari log lokal (`src/lib/activity.ts`, localStorage ber-skema, maks 20, tanpa data sensitif selain signature & jenis); kosong → EmptyState jujur.
5. **Your plan**: kartu plan aktif (dari `useEntitlement`; mock = Free), kuota AI/MCP yang tersisa jika tersedia, tombol "View plans".
6. **Quick actions**: Scan, Swap, Create token, Add liquidity.
7. Banner kondisional: RPC belum dikonfigurasi / wallet di network salah / mode devnet.

### T2 — AI Research
- Rapikan UI: panel input (token CA / dipilih dari scanner via query `?mint=`), tab mode (Summary / Risk / Score explanation / Compare), hasil dengan struktur (ringkasan, poin kunci, risiko, **evidence list** — data yang dipakai), `ModeBadge` (Server AI / Offline analysis) dengan penjelasan satu kalimat.
- **Jujur soal batasan** (KNOWN_LIMITATIONS #13-14): label "Experimental" + catatan bahwa jawaban offline berbasis aturan deterministik. Jika `analyze` belum mengambil data pasar nyata, **sambungkan** ke `/api/market/token/[address]` (fase 06) untuk evidence nyata — ini perbaikan scope kecil; selain itu jangan menambah kemampuan AI baru.
- Kuota: tampilkan dari respons server (jangan "approximate locally"); error 429 → Banner dengan waktu reset; semua string dari `content/ai.ts`.
- Aksesibilitas: hasil di `aria-live="polite"`, tombol "Copy result".

### T3 — Subscription (`/app/subscription`) & `/pricing`
- Satu komponen `PlanCard`/`PlanComparison` dipakai di `/pricing` (marketing) dan halaman app (app menambahkan status plan aktif). Data dari `/api/subscription/plans`.
- Kejujuran: selama `source = fallback_free`/program mock → Banner permanen "Paid plans are not available yet. No payment will be taken." Tombol subscribe **disabled** dengan alasan; tidak ada alur pembayaran semu.
- Hilangkan 52 inline style; tabel fitur per plan (centang/strip dengan ikon + teks alternatif).

### T4 — Developers (`/developers`) — dokumentasi API/MCP
- Layout dokumentasi 2 kolom (nav kiri sticky, konten kanan), bagian: Overview, Authentication (alur challenge → sign → session dari fase 01, dengan contoh `curl` & TypeScript yang **dijalankan dan diverifikasi** terhadap server lokal), Rate limits & quota (angka dari konstanta), Tools catalogue (tabel dari `catalogue.ts`: nama, deskripsi, minPlan, quotaCost, status supported/stub), Errors (kode), Changelog link.
- Bagian "Try it" opsional: tombol "Get session" memakai wallet (signMessage) lalu memanggil `tools` list; token ditampilkan **masked** dengan tombol copy, tidak disimpan di storage.
- Blok kode: `CodeBlock` dengan tombol copy, font mono, scroll horizontal, tema token (tanpa library highlight berat; boleh `shiki` build-time jika sudah disetujui → tanya, R8).

### T5 — Settings
Selesaikan sisa dari fase 04 (jika ada), tambahkan tautan ke `/security`, versi aplikasi, dan "Report an issue".

### T6 — Finalisasi design system
- `check-no-raw-hex` → **error** di CI dan `npm run check`. Hapus semua `TEMP(remove in prompt 0X)` yang tersisa; hapus `.gem-*` alias tailwind lama (setelah `grep` 0 pemakai) atau pertahankan dengan alasan di laporan.
- Hapus `src/app/globals.css` lama jika masih ada; `grep -rn "style={{" src` → laporkan jumlah akhir (target < 25, semuanya nilai dinamis & dikomentari).
- Konsistensi bahasa: semua teks UI English; `grep -rnP "Hubungkan|Silakan|Berhasil|Gagal|Lihat" src` → 0 di UI (komentar kode boleh).

## Larangan
- ❌ Data dummy di halaman app (kecuali `/_design` dan ProductPreview landing yang berlabel). ❌ Tombol yang tidak melakukan apa-apa. ❌ Menulis klaim fitur yang belum ada. ❌ Menambah fitur AI/analitik baru di luar T2.

## Acceptance Criteria
1. Tidak ada teks "coming soon"/"—" placeholder di halaman app (`grep -rn "coming soon\|Coming soon" src/app/\(app\)` → hanya pada status plan berbayar / fitur experimental yang dilabeli benar, tiap kemunculan dijelaskan di laporan).
2. `npm run check` (termasuk `check-no-raw-hex` error & `check-contrast`) hijau.
3. Contoh `curl`/TS di `/developers` terbukti jalan (tempel output permintaan nyata ke server lokal).
4. Tes: `useWatchlist`/`activity` skema & korup; `PlanComparison` render untuk plan mock; AI quota error 429 UI.
5. Screenshot semua halaman (375/1280) di `docs/reports/screens/08/`; tidak ada halaman bergaya lama tersisa (periksa manual: tabel checklist per route di laporan).
6. Quality Gate hijau.

## Output
`docs/reports/PROMPT-08-REPORT.md` + checklist per route.
