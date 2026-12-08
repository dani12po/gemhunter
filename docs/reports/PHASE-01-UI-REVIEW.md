# PHASE 01 — UI/UX Review (code-level, tanpa screenshot)

Metode: membaca `globals.css`, `tailwind.config.js`, `layout.tsx`, dan seluruh komponen/halaman; mengekstrak nilai aktual dari source. Tidak menjalankan dev server.

## 1. Palet warna aktual (dua sistem yang bertabrakan)

### Sistem A — dipakai oleh ~95% UI (inline style, source: globals.css + komponen)

| Token                         | Nilai                             | Kegunaan                                                                        |
| ----------------------------- | --------------------------------- | ------------------------------------------------------------------------------- |
| `--bg-dark`                   | `#1a1a1a`                         | background body (layout body juga `#1a1a1a`)                                    |
| `--bg-medium`                 | `#242424`                         | kartu/form                                                                      |
| `--bg-light`                  | `#2e2e2e`                         | nav active                                                                      |
| `--bg-lighter`                | `#383838`                         | tombol klasik                                                                   |
| panel input                   | `#111` / `#0d0d0d` / `#1a1a1a`    | input, quote panel, tx row                                                      |
| `--border` / `--border-light` | `#444` / `#555`                   | border                                                                          |
| `--text-primary`              | `#e8e8e8`                         | teks utama                                                                      |
| `--text-secondary`            | `#aaa`                            | teks sekunder                                                                   |
| `--text-muted`                | `#777` / `#666` / `#555` / `#444` | hierarki muted                                                                  |
| **`--accent`**                | **`#f5a623`** (amber)             | identitas utama: header bottom-border 2px, tombol utama, harga, logo dot, fokus |
| `--accent-dim`                | `#c7871c`                         | tombol accent, wallet trigger                                                   |
| `--green` / `--green-dim`     | `#5cb85c` / `#449944`             | sukses, balance, mainnet badge                                                  |
| `--red` / `--red-dim`         | `#d9534f` / `#b03030`             | error, burn, danger                                                             |
| `--blue`                      | `#5b9bd5`                         | link, devnet badge, route label                                                 |

### Sistem B — Tailwind theme (source: tailwind.config.js)

`background #0a0a0f`, `surface #0f0d1a`, `card #1a1625`, `solana.purple #9945ff`, `solana.green #14f195`, plus utility classes `score-ultra/score-green/...` di globals.css.

**Temuan utama**: Sistem B nyaris tidak terpakai (hanya `ErrorBoundary` memakai `#9945ff` untuk tombol). Konstanta `COLORS` di `lib/constants.ts` (purple #9945ff family) juga tidak dipakai. UI yang benar-benar dilihat pengguna adalah Sistem A (dark + amber "classic trading terminal"). Fase 03 harus memilih satu; baseline nyata = Sistem A.

## 2. Tipografi

- Body: `'Trebuchet MS', Verdana, Geneva, sans-serif`, 13px, line-height 1.5 (globals.css).
- Angka & address: monospace (`fontFamily: 'monospace'`), Share Tech Mono di-load via Google Fonts (hanya dipakai oleh kelas di globals.css; komponen memakai generic monospace — font load nyaris sia-sia).
- Hierarki ukuran: judul halaman 24–28px bold, section 14px, teks 12–13px, micro-label 9–11px uppercase `letter-spacing tracking-widest`.
- Bahasa campur ID/EN (label "From/To" Inggris, pesan error Indonesia).

## 3. Layout & struktur

- Header fixed 48px, max-width 1280/840 konten, padding-top 80–96px untuk kompensasi header.
- Nav desktop: 4 item (Scanner, Create Token, Liquidity, Burn LP) border-right 1px; active = `#2e2e2e` bg + underline amber.
- Mobile: hamburger (`.hamburger-btn` display none → CSS mobile), drawer menu.
- Halaman: scanner grid `token-grid` (CSS grid responsive), create-token 2 kolom (form + live preview), liquidity 2 kolom + tab add/remove, burn 2 kolom (1fr 1fr — **tanpa media query**, berpotensi sempit di mobile ≤360px).
- Swap: modal overlay `rgba(0,0,0,0.9)`, panel 480px, panel FROM/TO ala Raydium + tombol flip bulat 32px.

## 4. Komponen visual

- Kartu token: badge skor (`score-ultra` dst.), red flags list, tombol "Swap" per token; logo via `<img onError hide>`.
- Tombol: `.btn-classic` bevel ala desktop klasik (border-top terang, bottom gelap), varian accent/green/red.
- Toast swap: chip kanan-atas, warna sukses/error/info, auto-hilang 4 s.
- Wallet button: override `.wallet-adapter-button` (flat dark, 32px, radius 0) — konsisten dengan tema.
- Skeleton loading: 6 placeholder saat scan pertama.
- Empty state scanner: centered "tidak ada token".
- Error state scanner: panel merah gelap.
- Network badge: warna kondisional (mainnet hijau, devnet biru, unknown amber).

## 5. Loading / error / empty states

| Halaman      | Loading                                              | Empty                                                                       | Error                                                         |
| ------------ | ---------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Scanner      | skeleton 6 kartu + `caLoading` indikator             | ada (centered)                                                              | panel error + retry via refresh button                        |
| Swap         | "Menghitung..." pulse, silent refresh icon           | "—" placeholder, `~$0` USD **tidak pernah dihitung** (placeholder permanen) | inline error chip di bawah quote; toast sukses/gagal          |
| Liquidity    | txStatus building/signing/confirming + progress ring | empty positions + hint                                                      | handleTxError terperinci (0x1, 0x11, 0x1771, 403, rate limit) |
| Create token | statusMsg berjalan di tombol                         | n/a (form)                                                                  | alert() (blokir)                                              |
| Burn         | spinner + statusMsg                                  | "No positions"                                                              | alert()/statusMsg                                             |
| API upload   | —                                                    | —                                                                           | JSON `{success:false,error}` ke client → alert()              |

## 6. Aksesibilitas (dari kode)

- `<html lang="id">` benar; `viewport maximum-scale=1` (menghambat zoom — anti-a11y).
- Banyak `<div onClick>` tanpa role/tabindex (posisi LP di burn page; beberapa tombol-tombol visual).
- `aria-label` hanya pada hamburger.
- Kontras: teks muted `#666/#555` di atas `#1a1a1a` ≈ 3–4:1 (di bawah WCAG AA 4.5:1 untuk teks 12px).
- Form label pakai `<label>` dengan input terasosiasi (create token) — baik; beberapa input tanpa label (amount swap).
- Toast tidak `role="status"`; error panel bukan `role="alert"`.

## 7. Responsive (dari CSS/utilities)

- `token-grid` & grid md: Tailwind responsive dipakai di create-token (`md:grid-cols-2/3`).
- Burn page: `gridTemplateColumns: '1fr 1fr'` inline tanpa breakpoint.
- Swap modal: maxWidth 480, overflowY auto — mobile aman-ish.
- Nav mobile: hamburger + drawer (implementasi ada di Header bagian bawah, class `mobile-menu`).
- `maximum-scale=1` + input font 11px: iPhone zoom otomatis tidak aktif karena max-scale — input kecil tetap sulit.

## 8. Inkonsistensi & utang UI

1. Dua palet (A vs B) + `COLORS` constants yatim.
2. Ikon: emoji (⚠ ✕ ☰ ↕ ⟳) dan teks (S untuk search) — tidak ada icon set.
3. Style per halaman ditulis inline ribuan baris; tidak ada design token tunggal.
4. `~$0` placeholder swap tidak pernah dihitung (perlu price feed).
5. Teks "Token akan dibuat di Solana Mainnet" hardcode meski network bisa devnet.
6. Share Tech Mono di-load tapi tak dipakai komponen (request font sia-sia).
7. Bahasa campur; alert() untuk semua error blokir.
8. Footer modal swap: "POWERED BY OUR OWN IMPLEMENTATION • FEE 0.5%" — klaim redudan, fee disingkat (bukan masalah keamanan, tapi toning komunikasi).

## 9. Rekomendasi fase 03 (tanpa mengubah identitas)

- Jadikan Sistem A (dark `#1a1a1a` + amber `#f5a623` + green `#5cb85c` + red `#d9534f` + blue `#5b9bd5`) design token resmi; migrasi Tailwind theme ke nilai-nilai ini; hapus/redirect sistem B.
- Ekstrak semua nilai hex ke CSS variables + mapping Tailwind (`bg`, `surface`, `accent`...); hentikan inline style.
- Perbaiki kontras muted (naikkan ke ≥ #888 untuk teks 12px) dan izinkan pinch-zoom.
- Ganti alert() dengan toast/pattern error panel yang sudah ada di swap.
- Hitung estimasi USD di swap (price dari quote).
- Responsive audit burn page + grid 1fr → `repeat(auto-fit, minmax(320px, 1fr))`.
