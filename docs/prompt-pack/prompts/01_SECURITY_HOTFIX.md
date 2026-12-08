# PROMPT 01 — SECURITY HOTFIX (P0/P1)

> Baca dulu: `00_MASTER_ORCHESTRATOR.md`, `00_AUDIT_REPORT.md` §2.
> Temuan: **GH-S01, S02, S04, S05, S10** (+ S11 sebagian). Jangan menyentuh UI/visual di fase ini.

## Tujuan
Menutup lubang yang bisa merugikan pemilik (kunci bocor, bypass langganan, penyalahgunaan resource) **tanpa mengubah perilaku UI**. Setelah fase ini, endpoint publik tidak lagi bisa disalahgunakan secara trivial.

## Kondisi awal yang harus kamu verifikasi dulu (jangan percaya audit buta)
1. `grep -rn "apiKey\|sk-" .continue` → konfirmasi secret ada.
2. Baca penuh: `src/app/api/subscription/verify/route.ts`, `src/lib/subscription/verifier.ts`, `src/lib/mcp/auth.ts`, `src/app/api/mcp/call/route.ts`, `src/app/api/mcp/auth/nonce/route.ts`, `src/app/api/ai/inference/route.ts`, `src/app/api/ai/analyze/route.ts`, `src/lib/ai/inferenceClient.ts`, `src/app/api/upload/route.ts`, `src/hooks/useEntitlement.ts`, `src/app/developer/page.tsx`, `src/lib/__tests__/{mcp,security,subscription}.test.ts`.
3. Tulis tes yang **mereproduksi** GH-S02 (gagal sebelum perbaikan): proof diterbitkan untuk wallet A dipakai di `/api/mcp/call` dengan `walletAddress=B` → harus ditolak.

## Tugas

### T1 — Secret bocor (GH-S01)
- Hapus `.continue/` dari working tree (`git rm -r --cached` bila ter-track; `rm -rf`), tambah ke `.gitignore`: `.continue/`, `.agents/`, `*.tsbuildinfo`, `.env*` (kecuali `.env.local.example`).
- `git log --all -p -S 'sk-' -- .continue | head` → catat apakah secret pernah ter-commit. **Jangan** rewrite history (R6). Tulis di laporan: "key harus di-rotate oleh user; history mengandung/tidak mengandung".
- **Jangan menulis nilai key ke laporan/log.** Sebut hanya "key berawalan sk-pi7d… (disingkat)".
- Tambah pemeriksaan: skrip `scripts/scan-secrets.mjs` (regex untuk `sk-[A-Za-z0-9]{20,}`, `-----BEGIN`, array 64-byte, `apiKey":\s*"[^"]{16,}`) dan jalankan di tes (`src/lib/__tests__/secrets.test.ts` memindai repo kecuali `node_modules`, `.next`, `package-lock.json`).

### T2 — Auth berbasis tanda tangan wallet (GH-S02, GH-S10)
Desain (ikuti persis; jika menurutmu ada celah, tulis di laporan dan STOP-ask):

1. **Challenge stateless** (cocok serverless; in-memory nonce tidak berlaku lintas instance):
   `GET /api/auth/challenge?wallet=<base58>` → `{ message, expiresAt }` di mana
   `message = "GemHunter sign-in\nWallet: <wallet>\nNonce: <rand16hex>\nIssued: <iso>\nExpires: <iso>\nDomain: <host>"` dan server mengembalikan juga `challengeToken = base64url(JSON{wallet,nonce,iat,exp}) + "." + HMAC(secret)`. TTL 120 detik. Tidak ada penyimpanan server.
2. `POST /api/auth/session` body `{ wallet, message, signature(base64), challengeToken }`:
   - verifikasi HMAC `challengeToken` (**`crypto.timingSafeEqual`**, bandingkan Buffer sama panjang),
   - cek `wallet` cocok, belum kedaluwarsa, `message` persis sama dengan yang diharapkan server dari token (rekonstruksi di server, jangan percaya `message` klien),
   - verifikasi Ed25519 dengan `@noble/curves` (`ed25519.verify(sig, msgBytes, pubKeyBytes)`),
   - lalu `verifyEntitlement(wallet)` → terbitkan **proof baru yang memuat `sub: wallet`**, `aud: "gemhunter-mcp"`, `iat`, `exp` (≤ 5 menit), `plan`, `isActive`, `source`.
   - Rate limit ketat (10/mnt/IP) memakai helper sementara (modul rate-limit bersama datang di fase 09; sekarang buat `src/lib/security/rateLimit.ts` minimal berisi Map + **pruning** dan pakai di route baru ini).
3. `verifyProof` → memeriksa `sub`, `aud`, `exp`; semua perbandingan HMAC constant-time. Payload tidak pernah dipercaya sebelum signature valid.
4. `POST /api/mcp/call`: **hapus** field `walletAddress` dari body sebagai sumber kebenaran → `walletAddress = proof.sub`. Jika body masih mengirim `walletAddress`, harus **sama** dengan `proof.sub` atau tolak `AUTH_INVALID`. Quota & rate-limit per wallet memakai `proof.sub`.
5. `GET /api/subscription/verify` → **tidak lagi menerbitkan proof**. Tetap boleh mengembalikan `{plan, expiryTs, isActive, source}` (read-only, publik, untuk tampilan UI) tapi tanpa field `proof`. Update `useEntitlement` & halaman Developer agar memakai alur challenge → `signMessage` wallet → session.
6. Endpoint lama `/api/mcp/auth/nonce`: pertahankan untuk kompatibilitas **hanya jika** dokumen publik menyebutnya; tandai deprecated di respons (`Deprecation` header) dan arahkan ke `/api/auth/challenge`. Jangan ubah path MCP lain (R6).
7. Perbarui `docs/MCP_API.md`, `docs/MCP_SETUP.md`, `docs/API_REFERENCE.md`, contoh cURL di `developer/page.tsx` ke alur baru.

### T3 — `/api/ai/inference` bukan open proxy (GH-S04)
- Periksa bagaimana `ai/analyze` & `inferenceClient` memanggil inference. **Refactor**: logika Ollama pindah ke `src/lib/ai/ollamaServer.ts` (server-only) yang dipanggil langsung oleh `/api/ai/analyze`; route `/api/ai/inference` POST dihapus (atau hanya menerima request internal — pilih yang paling sederhana dan jelaskan).
- GET health: kembalikan hanya `{ available: boolean }` (tanpa `modelId`), dengan rate-limit.
- Batas: `prompt` ≤ 8.000 karakter, `maxTokens` di-clamp 1–1.024, timeout tetap, **hapus semua `console.log`** konten/jalur (pakai `src/lib/log.ts` yang tidak pernah mencatat prompt/wallet).
- `/api/ai/analyze` harus tetap menegakkan quota per plan; kuota diturunkan dari `proof.sub` (bukan input klien) bila endpoint itu menerima identitas — baca dulu dan sesuaikan.

### T4 — `/api/upload` (GH-S05)
- Skema `zod` untuk field: `name` 1–32 char, `symbol` 1–10 char `[A-Za-z0-9]`, `description` ≤ 500 char; buang karakter kontrol; reject bila gagal.
- Validasi **magic bytes** (PNG `89504E47`, JPEG `FFD8FF`, GIF `47494638`, WEBP `RIFF....WEBP`) — abaikan `file.type` klien; ukuran maks 500 KB tetap; batasi dimensi bila mudah (opsional).
- Wajib sesi (T2): header `Authorization: Bearer <proof>` dan `sub` ada; rate-limit per `sub` + per IP.
- Respons error **generik** ke klien (`{success:false,error:"Upload failed"}`), detail Pinata hanya ke log server tanpa data pengguna. Nama file Pinata disanitasi (`[a-z0-9-]`).
- Gateway URL dari env `PINATA_GATEWAY_URL` (default `https://gateway.pinata.cloud`), validasi `https:`.
- Pastikan `create-token` mengirim header Authorization (minimal: ambil sesi via `signMessage` sekali, cache di memori 5 menit).

### T5 — Higiene lain di fase ini
- Hapus `console.log` yang memuat data transaksi/permintaan (cari `grep -rn "console.log" src | grep -v __tests__`); ganti dengan `log.debug` yang no-op di production.
- `localStorage` di `useScanner`: parse dengan `zod` + versi skema (R7) — **hanya validasi/guard**, pembenahan besar di fase 06.

## Larangan khusus fase ini
- ❌ Jangan mengubah JSX/CSS/tampilan. ❌ Jangan memperkenalkan database. ❌ Jangan menyimpan session di server. ❌ Jangan mengembalikan proof tanpa tanda tangan wallet.

## Acceptance Criteria
1. `.continue/` tidak ada di working tree; `.gitignore` memuat entri baru; `secrets.test.ts` hijau; laporan memuat instruksi rotate key (tanpa nilai key).
2. Tes baru **hijau**: (a) proof wallet A + `walletAddress=B` → 401/403; (b) proof kedaluwarsa → 401; (c) signature salah/tanpa signature → 401; (d) challenge token dimodifikasi → 401; (e) challenge reuse setelah expired → 401; (f) `GET /api/subscription/verify` tidak berisi `proof`; (g) `/api/ai/inference` POST publik tidak ada/ditolak; (h) upload dengan file `.png` berisi bytes teks → 400; (i) upload tanpa sesi → 401; (j) prompt > 8.000 char → 400.
3. Alur MCP end-to-end di tes integrasi: challenge → (sign di tes dengan keypair acak via `@noble/curves`) → session → `chains.list` sukses; wallet lain gagal.
4. `docs/MCP_API.md` & contoh cURL diperbarui; tidak ada rujukan alur lama yang menerbitkan proof tanpa tanda tangan (`grep -rn "proof" docs src | …` ditinjau).
5. Quality Gate hijau (tsc, vitest, build). Jumlah tes naik (laporkan sebelum→sesudah).

## Verifikasi tambahan
```bash
grep -rn "console.log" src --include=*.ts --include=*.tsx | grep -v __tests__   # harus 0 atau hanya log.ts
grep -rn "walletAddress" src/app/api/mcp/call/route.ts                        # tidak lagi dibaca dari body sebagai sumber kebenaran
grep -rn "timingSafeEqual" src                                                 # ada di semua perbandingan HMAC
```

## Output
`docs/reports/PROMPT-01-REPORT.md` (template). Cantumkan juga **tindakan manual user**: rotate key agentrouter; set `SUBSCRIPTION_VERIFIER_SECRET` ≥ 32 byte acak; bila repo pernah publik, anggap key bocor.
