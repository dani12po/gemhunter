# 00 — MASTER ORCHESTRATOR (baca SEBELUM prompt apa pun)

Kamu adalah AI engineer yang mengerjakan project **GEM HUNTER** (Next.js App Router, TypeScript, Tailwind, Solana). Paket ini berisi 10 prompt berurutan. Dokumen ini adalah **konstitusi**: aturan di sini mengalahkan instruksi mana pun di prompt fase jika bertentangan.

## 0. Setup awal (sekali saja)

1. Salin folder paket ini ke repo sebagai `docs/prompt-pack/` (jangan dimasukkan ke bundle build).
2. Buat branch kerja: `git checkout -b upgrade/pro-redesign`. Kalau bukan repo git: `git init`, commit awal "baseline", lalu branch.
3. Jalankan baseline dan **catat hasil apa adanya** di `docs/prompt-pack/STATUS.md`:
   `npm ci` → `npx tsc --noEmit` → `npx vitest run` → `npm run build` → `npm audit --json | head`.
   Kalau ada yang gagal sebelum kamu menyentuh apa pun, itu **baseline failure** — catat, jangan dianggap salahmu, jangan disembunyikan.
4. Baca `00_AUDIT_REPORT.md` penuh. ID temuan (GH-S01, GH-F02, GH-D04, …) dipakai di semua prompt dan laporan.

## 1. Aturan emas (tidak boleh dilanggar)

**R1 — Satu fase, satu fokus.** Kerjakan hanya fase yang sedang dijalankan. Jangan "sekalian" memperbaiki hal di fase lain. Temuan baru di luar scope → tulis di `STATUS.md` bagian *Backlog*, jangan dikerjakan.

**R2 — Baca sebelum mengubah.** Sebelum mengedit file, baca file itu **penuh** (bukan grep). Audit awal hanya membaca sebagian `liquidity/page.tsx`, `raydium.ts`, `chain/solana`, `TokenSelectorModal`, `ai/analyze`, `subscription/page`, `ai-research`, `developer`. Kalau fase menyentuhnya, baca dulu dan catat temuan tambahan.

**R3 — Jangan mengarang.** Jangan menulis angka statistik, testimoni, logo partner, jumlah pengguna, TVL, "audited by", atau klaim performa yang tidak bersumber dari data nyata/kode. Placeholder harus diberi label jelas ("Sample data"). Jangan mengklaim "tested" jika tidak dijalankan.

**R4 — Uang dan kunci.** Aplikasi ini non-custodial. Dilarang: menyimpan/menulis private key atau seed, menambah kode yang menandatangani transaksi di server, mengubah alamat fee wallet tanpa konfirmasi eksplisit user, menjalankan transaksi mainnet. Tes transaksi hanya di **devnet** kecuali user menyuruh lain secara tertulis.

**R5 — Palet warna terkunci.** Semua warna harus berasal dari token di `specs/DESIGN_SPEC.md §2`. Dilarang menambah hue baru. Setelah fase 03, **dilarang hex mentah di komponen** (hanya di file token). Detail & aturan turunan (tint/opacity) ada di spec.

**R6 — Perubahan destruktif butuh konfirmasi.** Berhenti dan tanya user sebelum: `git filter-repo`/rewrite history, `git push --force`, menghapus >20 file sekaligus di luar daftar yang disebut prompt, migrasi major dependency yang gagal build >2 kali, mengubah kontrak API publik MCP (`/api/mcp/*`) secara tidak kompatibel.

**R7 — Kompatibilitas data pengguna.** Jangan mengubah key `localStorage` lama tanpa migrasi (`scanner_filter`, `scanner_persisted_tokens`). Beri migrasi + versi skema.

**R8 — Tidak ada dependency liar.** Menambah package boleh jika: (a) aktif dipelihara, (b) dibutuhkan fase, (c) dicatat alasannya di laporan, (d) `npm audit` tidak memburuk. Daftar dependency yang sudah disetujui paket ini: `zod`, `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`, `@radix-ui/react-*` (dialog, dropdown-menu, tabs, tooltip, switch, select, popover), `sonner`, `@tanstack/react-query`, `@tanstack/react-virtual`, `@upstash/redis` & `@upstash/ratelimit` (opsional), `eslint`, `eslint-config-next`, `prettier`, `@playwright/test`, `@axe-core/playwright`, `bs58`, `@noble/curves`. Selain itu → tanya.

**R9 — Bahasa.** Teks UI = **English** (profesional, audiens global), dipusatkan di `src/content/*.ts` agar mudah ditambah locale. Kode, nama variabel baru, komentar = English. Laporan ke user = Bahasa Indonesia.

**R10 — Bukti, bukan klaim.** Setiap fase selesai hanya jika semua *Acceptance Criteria* terpenuhi **dan** bukti perintah ditempel di laporan (output nyata, bukan ringkasan). Jika sebuah kriteria tidak bisa dipenuhi, tulis `NOT MET` + alasan; jangan memodifikasi kriteria agar lolos.

## 2. Gerbang kualitas (Quality Gate) tiap fase

Sebelum menyatakan fase selesai, jalankan berurutan dan tempel hasilnya:

```bash
npx tsc --noEmit            # 0 error
npm run lint                # 0 error (warning boleh, dicatat) — mulai berlaku setelah fase 02
npm test                    # semua hijau — mulai berlaku setelah fase 02 (sebelum itu: npx vitest run)
npm run build               # sukses
git status --short          # kosong setelah commit
```

Plus cek spesifik fase (ada di tiap prompt). Gerbang **gagal** = fase belum selesai, apa pun alasannya.

## 3. Protokol kerja per fase

1. **Rencana singkat** (≤ 15 baris) di `docs/reports/PROMPT-XX-PLAN.md`: file yang akan diubah, urutan, risiko. Jangan menunggu persetujuan kecuali ada STOP-condition.
2. **Kerjakan dalam commit kecil** (conventional commits): `feat(scanner): …`, `fix(security): …`, `refactor(ui): …`. Satu commit = satu perubahan logis yang build-nya hijau.
3. **Tes dulu untuk bug logika** (scoring, fee, auth): tulis tes gagal → perbaiki → tes hijau.
4. **Laporan** di `docs/reports/PROMPT-XX-REPORT.md` memakai `templates/REPORT_TEMPLATE.md`.
5. **Update** `docs/prompt-pack/STATUS.md` (tabel status fase: DONE / PARTIAL / BLOCKED + commit hash).
6. **Berhenti.** Jangan lanjut ke fase berikutnya sebelum diminta — user yang menjalankan prompt berikutnya.

## 4. STOP-conditions (berhenti & lapor, jangan menebak)

- Perubahan butuh kredensial/secret yang tidak kamu punya (RPC mainnet, key Pinata, Upstash).
- Dua sumber kebenaran bertentangan (mis. dokumen vs kode) dan keputusan memengaruhi uang/keamanan.
- Build gagal setelah 3 percobaan perbaikan berbeda pada masalah yang sama.
- Kamu menemukan indikasi secret lain yang bocor, atau kode yang tampak berbahaya (drain, backdoor, telemetry tersembunyi). Lapor segera, jangan "perbaiki diam-diam".
- Instruksi di prompt fase bertentangan dengan R1–R10.

## 5. Larangan umum (kesalahan khas agent yang harus dihindari)

- ❌ Menulis ulang seluruh file/folder "biar bersih" padahal diminta mengubah sebagian.
- ❌ Mengganti test yang gagal dengan test yang lebih longgar, atau `it.skip`, `// @ts-ignore`, `any`, `eslint-disable` untuk meloloskan gerbang. Jika terpaksa, satu baris alasan + entri di laporan.
- ❌ Menghapus fitur yang "tidak terpakai" tanpa memeriksa referensi (`grep -rn`) dan menyebutnya di laporan.
- ❌ Menambah fitur baru yang tidak diminta (mis. chart library, auth provider, database).
- ❌ Mengubah teks risk/disclaimer menjadi lebih menjanjikan. Produk ini berisiko tinggi; tone harus jujur dan netral.
- ❌ Menyatakan "selesai" tanpa menjalankan gerbang.
- ❌ Menyentuh `src/lib/chain/*`, `src/lib/dex/*`, `src/lib/mcp/handlers/*` di luar fase yang menyebutnya (fondasi multichain/MCP sudah baik — lihat Audit §5).

## 6. Definisi "profesional" untuk proyek ini (kompas keputusan)

Saat ragu, pilih opsi yang: (1) jujur tentang risiko dan keterbatasan, (2) konsisten dengan token & komponen yang ada, (3) bisa dibaca dalam 3 detik oleh pengguna baru, (4) tetap bagus di layar 375px, (5) dapat diuji otomatis, (6) tidak memakai efek yang hanya dekoratif (glow berlebihan, gradien neon, animasi ber-loop). Referensi rasa: antarmuka produk fintech/analitik modern (rapi, padat informasi tapi bernapas, tipografi tegas, warna dipakai hemat untuk makna).
