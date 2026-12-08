# PROMPT-XX REPORT — <nama fase>

- Tanggal: <YYYY-MM-DD>
- Branch / commit akhir: <hash>
- Status: DONE | PARTIAL | BLOCKED

## 1. Ringkasan (≤ 8 baris)
<apa yang berubah, dalam bahasa manusia>

## 2. Temuan audit yang ditangani
| ID | Status (FIXED / PARTIAL / WONT-FIX / NOT-REPRODUCIBLE) | Bukti singkat (file:baris atau tes) |
|---|---|---|

## 3. Perubahan
- File ditambah: …
- File diubah: …
- File dihapus: … (alasan + bukti `grep` tidak ada referensi)
- Dependency: + … / − … (alasan, hasil `npm audit` sebelum → sesudah)

## 4. Acceptance Criteria
| # | Kriteria | MET / NOT MET | Bukti |
|---|---|---|---|

## 5. Quality Gate (tempel output NYATA)
```
$ npx tsc --noEmit
…
$ npm run lint
…
$ npm test
…
$ npm run build
…
```

## 6. Temuan baru di luar scope (masuk Backlog, tidak dikerjakan)
- …

## 7. Tindakan manual untuk user
- …

## 8. Risiko / hal yang belum diverifikasi
<jujur: apa yang TIDAK kamu uji, kenapa>
