# GEM HUNTER — Prompt Pack (Pro Redesign + Perbaikan Menyeluruh)

Paket prompt berurutan untuk AI agent (Claude Code, Cursor, Codex, Continue, dsb.) agar pengerjaan **tidak ngawur**: tiap fase punya konteks, daftar file yang wajib dibaca, tugas persis, larangan, kriteria lolos yang bisa diverifikasi, dan format laporan.

Hasil akhir yang dituju:
- Tampilan profesional (fintech/analitik modern) dengan **palet warna lama dipertahankan persis**.
- **Landing page utama** di `/` sebelum masuk dApp (`/app/*`).
- Bug logika, celah keamanan, dan fondasi teknis diperbaiki.

## Isi paket

```
GEMHUNTER_PROMPT_PACK/
├─ README.md                      ← kamu di sini
├─ 00_AUDIT_REPORT.md             ← hasil audit (ID temuan GH-S/F/D, bukti, severity)
├─ 00_MASTER_ORCHESTRATOR.md      ← aturan emas + gerbang kualitas (WAJIB dibaca agent tiap sesi)
├─ specs/
│  ├─ DESIGN_SPEC.md              ← palet terkunci, tipografi, komponen, layout, kontras
│  ├─ LANDING_SPEC.md             ← 12 seksi landing + wireframe + anggaran performa
│  └─ ROUTE_MAP.md                ← struktur route baru + redirect lama→baru
├─ prompts/
│  ├─ 01_SECURITY_HOTFIX.md       ← key bocor, auth wallet, open proxy, upload
│  ├─ 02_FOUNDATION_TOOLING.md    ← deps, env tunggal, ESLint, CI, upgrade Next
│  ├─ 03_DESIGN_SYSTEM.md         ← token, font, komponen, restyle wallet
│  ├─ 04_APP_SHELL_ROUTING.md     ← route group, AppShell, redirect, SEO dasar
│  ├─ 05_LANDING_PAGE.md          ← halaman utama + pricing/security/legal
│  ├─ 06_SCANNER_REWORK.md        ← bug skor, data layer, UI scanner publik
│  ├─ 07_TRADING_PAGES.md         ← fee swap, swap, create token, liquidity, burn
│  ├─ 08_PAGES_POLISH.md          ← overview, AI, subscription, developers, settings
│  ├─ 09_BACKEND_HARDENING.md     ← rate limit bersama, CSP nonce, validasi, log
│  └─ 10_QA_RELEASE_GATE.md       ← e2e, a11y, performa, verdict rilis jujur
└─ templates/REPORT_TEMPLATE.md   ← format laporan tiap fase
```

## Cara pakai (langkah demi langkah)

1. **Rotate API key yang bocor dulu** (lihat Audit GH-S01). Ini tindakan manual Anda — agent tidak bisa melakukannya.
2. Ekstrak project GemHunter ke repo kerja, lalu salin folder ini ke `docs/prompt-pack/` di dalamnya.
3. Buka sesi baru AI agent di root repo. Tempel **prompt pembuka** berikut sekali per sesi:

   > Baca `docs/prompt-pack/00_MASTER_ORCHESTRATOR.md` dan `docs/prompt-pack/00_AUDIT_REPORT.md` sampai habis. Patuhi aturan R1–R10. Konfirmasi dengan 5 baris ringkasan aturan terpenting, lalu tunggu instruksi fase.

4. Jalankan **satu fase per sesi/perintah**, urut 01 → 10:

   > Kerjakan `docs/prompt-pack/prompts/0X_NAMA_FASE.md` sekarang. Ikuti protokol di Master Orchestrator §3. Jangan lanjut ke fase berikutnya.

5. Setelah agent selesai, **periksa sendiri** (lihat "Cara memeriksa pekerjaan agent" di bawah) sebelum memulai fase berikutnya. Jika gagal, tempel balik temuanmu: *"Kriteria #N NOT MET. Perbaiki hanya itu, jalankan ulang gerbang, perbarui laporan."*
6. Fase 05 (landing) membutuhkan fase 03–04; jangan loncat urutan. Fase 01–02 boleh dibuat ringkas, tapi **jangan dilewati**.

## Cara memeriksa pekerjaan agent (5 menit per fase)

- Buka `docs/reports/PROMPT-0X-REPORT.md`: semua kriteria harus MET dengan **output perintah asli** (bukan ringkasan).
- Jalankan sendiri: `npm run check && npm run build`.
- `git log --oneline` — commit kecil & bermakna, bukan satu commit raksasa.
- Buka `/_design` (fase 03) dan halaman terkait di lebar 375 & 1280.
- Curigai laporan yang: tanpa angka, tanpa screenshot, menyebut "seharusnya berfungsi", atau mengubah ambang tes.

## Keputusan desain yang sudah diambil (ubah di sini bila tidak setuju, sebelum mulai)

| Keputusan | Alasan | Cara mengubah |
|---|---|---|
| Bahasa UI default **English** | audiens crypto global, tampak lebih profesional; teks dipusatkan di `src/content` | Ubah R9 di Master + `lang` |
| Landing di `/`, dApp di `/app/*` | landing ringan tanpa bundle wallet; redirect dari URL lama | Edit `specs/ROUTE_MAP.md` |
| Scanner **publik tanpa wallet** | wallet-gate membunuh konversi; scanner hanya pakai data publik | Prompt 06 §T3 |
| Font Inter + JetBrains Mono, ikon lucide | modern, gratis, via `next/font` | `DESIGN_SPEC.md §3, §5` |
| Subscription berbayar tetap "Coming soon" | program on-chain masih MOCK | Prompt 08 §T3 |
| Tidak ada angka/testimoni karangan | risiko reputasi & hukum | Master R3 |

## Batas audit (jujur)
Audit ini **statis**: `tsc`, `vitest`, `next build` tidak dijalankan ulang (tanpa `node_modules` & jaringan). Beberapa file besar (liquidity, raydium, TokenSelector, ai/analyze) hanya dibaca sebagian — prompt mewajibkan agent membacanya penuh dan melaporkan temuan tambahan. Dugaan GH-S03 (fee Jupiter) **belum diuji on-chain**; Prompt 07 mewajibkan bukti.
