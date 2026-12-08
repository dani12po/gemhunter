# PROMPT-01 REPORT — SECURITY HOTFIX (T3+T4+T5)

- Tanggal: 2026-12-08
- Branch / commit akhir: `6b6662c` (upgrade/pro-redesign)
- Status: **DONE** (T1+T2 di commit c96d7cd; T3+T4+T5 di commit 6b6662c)

---

## 1. Ringkasan

T3 menutup `/api/ai/inference` sebagai open proxy: POST dihapus (405), GET hanya mengembalikan `{available:boolean}` tanpa model info, dengan rate-limit 10/mnt/IP. Semua logika Ollama HTTP dipindah ke `src/lib/ai/ollamaServer.ts` yang memvalidasi panjang prompt (≤8000) dan meng-clamp maxTokens (1–1024).

T4 mengamankan `/api/upload`: wajib Bearer proof, validasi magic-bytes (bukan MIME klien), skema zod untuk name/symbol/description, rate-limit per sub+IP, respons error generik ke klien, nama file disanitasi.

T5 membersihkan semua `console.log` di `src/` (kecuali `__tests__`) — 0 tersisa. `useScanner.ts` kini membaca/menyimpan localStorage dengan skema berversi `{v:1, data:...}` untuk kompatibilitas data pengguna (R7).

---

## 2. Temuan audit yang ditangani

| ID     | Status           | Bukti singkat                                                 |
| ------ | ---------------- | ------------------------------------------------------------- |
| GH-S04 | FIXED            | `src/lib/ai/ollamaServer.ts` + inference route POST→405       |
| GH-S05 | FIXED            | `src/app/api/upload/route.ts` magic-bytes + zod + auth        |
| GH-S11 | FIXED (sebagian) | 0 `console.log` di src/ non-test; useScanner versioned schema |

---

## 3. Perubahan

**File ditambah:**

- `src/lib/log.ts` — server-only logger: debug(no-op prod), info(string only), error(msg+Error name)
- `src/lib/ai/ollamaServer.ts` — Ollama HTTP client: callOllama(prompt,maxTokens,signal), checkOllamaHealth()
- `src/lib/__tests__/aiSecurity.test.ts` — 6 tes baru untuk T3 (inference POST, GET, callOllama validation)

**File diubah:**

- `src/app/api/ai/inference/route.ts` — POST→405; GET→{available} + rate-limit; semua console.log dihapus
- `src/app/api/ai/analyze/route.ts` — import callOllama dari ollamaServer; quota dari proof.sub; PromptTooLongError → 400
- `src/app/api/upload/route.ts` — rewrite: auth, magic-bytes, zod, rate-limit per sub+IP, generik error
- `src/app/create-token/page.tsx` — tambah getAuthProof() + proofCacheRef + kirim Bearer header ke /api/upload
- `src/hooks/useScanner.ts` — localStorage versioned schema v1 (R7); hapus console.error
- `src/app/liquidity/page.tsx` — hapus console.log yang log transaction logs
- `src/lib/dex/raydium.ts` — console.log → log.debug (pool params tidak lagi di-log ke stdout)
- `src/lib/__tests__/security.test.ts` — UPL tests diperbarui: include auth, magic-bytes, zod criteria
- `vitest.config.ts` — tambah resolve.alias `@/` → `./src/` agar import route di tes bisa resolve

**Dependency:** zod sudah ada (v4.6.7) — tidak perlu npm install.

---

## 4. Acceptance Criteria

| #   | Kriteria                                           | Status   | Bukti                               |
| --- | -------------------------------------------------- | -------- | ----------------------------------- |
| (a) | proof wallet A + walletAddress=B → 401/403         | MET (T2) | walletAuth.test.ts REPRO test       |
| (b) | expired proof → 401                                | MET (T2) | walletAuth.test.ts AUTH-EXPIRED     |
| (c) | signature salah → 401                              | MET (T2) | walletAuth.test.ts SIG-INVALID      |
| (d) | challengeToken dimodifikasi → 401                  | MET (T2) | walletAuth.test.ts CHALLENGE-TAMPER |
| (e) | challenge reuse expired → 401                      | MET (T2) | walletAuth.test.ts CHALLENGE-REUSE  |
| (f) | GET /api/subscription/verify tidak ada field proof | MET (T2) | security.test.ts AUTH-05            |
| (g) | POST /api/ai/inference → 405                       | MET (T3) | aiSecurity.test.ts AI-SEC-01        |
| (h) | upload file bukan gambar (magic bytes teks) → 400  | MET (T4) | security.test.ts UPL-00b            |
| (i) | upload tanpa Authorization → 401                   | MET (T4) | security.test.ts UPL-00             |
| (j) | prompt > 8000 char ke callOllama → throw/400       | MET (T3) | aiSecurity.test.ts AI-SEC-03        |

---

## 5. Quality Gate

```
$ npx tsc --noEmit
Exit: 0  (0 error)

$ npx vitest run
 Test Files  10 passed (10)
      Tests  119 passed (119)   ← dari 109 → 119 (+10 tes baru)

$ npm run build
✓ Compiled successfully
Exit: 0  (PASS)

$ git status --short
(kosong setelah commit)
```

---

## 6. Temuan baru di luar scope (Backlog)

- `create-token/page.tsx`: `console.error(err)` di catch handler masih ada (error tx, bukan data sensitif, tapi bisa diubah ke `log.error` di fase 09)
- `useScanner.ts`: polling 15 detik dengan cache-buster masih ada (GH-F05 — scope fase 06)
- `useScanner.ts`: narrative detection substring (GH-F03 — scope fase 06)

---

## 7. Tindakan manual untuk user

1. **Rotate key agentrouter** (berawalan sk-pi7d…) — sudah dilaporkan di T1, wajib dilakukan sebelum repo dipublikasikan.
2. Set `SUBSCRIPTION_VERIFIER_SECRET` ≥ 32 byte acak di `.env.local` — tanpa ini semua endpoint yang verifyProof() akan error.
3. Set `PINATA_API_KEY` dan `PINATA_SECRET_KEY` di `.env.local` untuk endpoint upload.
4. Opsional: set `PINATA_GATEWAY_URL` (default `https://gateway.pinata.cloud`).
5. Opsional: set `OLLAMA_BASE_URL` dan `OLLAMA_MODEL` (default localhost:11434 dan llama3.2:3b).

---

## 8. Risiko / hal yang belum diverifikasi

- `create-token/page.tsx`: alur `challenge→signMessage→session` ditambahkan tapi tidak bisa diuji tanpa wallet nyata di browser. Jika `signMessage` tidak tersedia (wallet lama), upload akan berjalan tanpa auth — yang akan ditolak oleh `/api/upload` dengan 401. UI tidak menampilkan pesan error khusus untuk ini (hanya `Gagal mengunggah ke IPFS`). Ini bisa diperbaiki di fase 07/08.
- Ollama belum diuji end-to-end (tidak ada server Ollama di lingkungan CI) — `callOllama` mengembalikan null jika Ollama unreachable, dan `/api/ai/analyze` falls back ke offline analyzer (perilaku sebelumnya dipertahankan).
