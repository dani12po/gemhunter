# PROMPT 07 — TRADING & TOKEN TOOLS (Swap, Create Token, Liquidity, Burn LP)

> Baca dulu: `00_MASTER_ORCHESTRATOR.md` (R4 uang/kunci!), `specs/DESIGN_SPEC.md`, `00_AUDIT_REPORT.md` (GH-S03, S12, F11, F12, F13, D04, D08), `docs/TRADING.md`, `docs/KNOWN_LIMITATIONS.md` #3-6, #20.
> **Baca PENUH sebelum mengubah** (audit awal hanya membaca sebagian): `src/components/swap/{SwapUI,SwapModal,TokenSelectorModal}.tsx`, `src/app/liquidity/page.tsx` (1.454 baris), `src/app/burn-liquidity/page.tsx`, `src/app/create-token/page.tsx`, `src/lib/dex/{index,raydium,types}.ts`, `src/lib/chain/solana/index.ts`, `src/app/api/jupiter/{quote,swap}/route.ts`, tes terkait.
> Prasyarat: Prompt 01–06. Semua tes transaksi di **devnet** (R4).

## Tujuan
Memperbaiki fee swap yang kemungkinan salah (GH-S03), merapikan pengalaman transaksi (aman, jelas, bisa diuji), dan memecah monolit menjadi modul kecil — **tanpa mengubah perilaku keuangan yang sudah benar**.

## Tugas

### T1 — Fee swap Jupiter yang benar & ditegakkan server (GH-S03) — PRIORITAS
1. **Riset dulu, tulis temuan**: baca dokumentasi resmi Jupiter Swap API *saat ini* (parameter `platformFeeBps`, `feeAccount`, syarat token account, mint mana yang boleh menjadi fee). Catat URL dan tanggal akses di laporan. Jangan mengandalkan ingatan.
2. Rancang (sesuaikan dengan dokumen resmi, jika berbeda dari asumsi di bawah, **ikuti dokumen** dan jelaskan):
   - `feeAccount` harus **associated token account milik fee wallet** untuk mint fee (umumnya mint output pada ExactIn, atau input). Derive di server: `getAssociatedTokenAddressSync(feeMint, FEE_WALLET)`.
   - ATA belum ada → **jangan** membuat otomatis dengan dana user. Opsi aman: (a) fee dinonaktifkan untuk pasangan itu + log metrik, atau (b) daftar mint "fee-enabled" (SOL/USDC/USDT, wSOL) yang ATA-nya disiapkan oleh admin; tampilkan di UI "Platform fee: 0.5%" atau "No platform fee for this pair" secara jujur.
3. **Server yang menentukan fee**: `/api/jupiter/quote` dan `/api/jupiter/swap` mengabaikan `platformFeeBps`/`feeAccount` dari klien; server menyuntikkan nilai dari env tervalidasi (`PLATFORM_FEE_BPS`, `NEXT_PUBLIC_PLATFORM_FEE_WALLET`). Quote & swap harus konsisten (fee yang sama).
4. Tes unit: derive ATA benar; klien mengirim fee palsu → diabaikan; pasangan tanpa ATA → fee 0 + flag; bps di luar 0–1000 → 400.
5. **Tes nyata (devnet)** untuk memastikan swap tidak gagal karena fee. Jika Jupiter tidak mendukung devnet untuk rute itu, lakukan simulasi `simulateTransaction` terhadap transaksi yang dikembalikan di mainnet **tanpa mengirim** (R4), dan tulis bukti. Jika tidak bisa diuji sama sekali → tandai `NOT VERIFIED ON-CHAIN` di laporan + instruksi tes manual ≤ $1 untuk user.

### T2 — Swap UX & kode
- Pecah `SwapUI.tsx` (474 baris, 64 inline style) menjadi: `useSwapQuote` (React Query, debounce 400ms, auto-refresh 15s, countdown), `useTokenBalances` (**satu** `getParsedTokenAccountsByOwner` per program (Token & Token-2022) + saldo SOL; bukan loop per token — GH-F12), `SwapForm`, `SwapSettings` (slippage presets + custom, validasi 0.05–50%, peringatan > 3%), `SwapReview` (rute, price impact, minimum received, fee platform, fee jaringan), `SwapStatus`.
- Peringatan keselamatan: price impact > 1% kuning, > 5% merah + konfirmasi tambahan; token dengan flag risiko HIGH (dari scanner) → Banner "High risk token" sebelum konfirmasi; **jangan** memblokir.
- Eksekusi: `VersionedTransaction.deserialize` → (opsional) `simulateTransaction` → `sendTransaction` → `confirmTransaction` memakai `{signature, blockhash, lastValidBlockHeight}`; tangani expired/blockhash, user reject, slippage exceeded, insufficient funds dengan pesan jelas (`src/lib/errors/solana.ts` terpusat + tes). Toast sukses dengan `TxLink` (explorer helper fase 02, cluster benar).
- Hapus emoji/`alert`; semua teks lewat `src/content/trade.ts`; tanpa inline style/hex.
- Halaman `/app/swap` (baru) memakai komponen yang sama; `SwapModal` (Quick Swap) membungkus komponen yang sama (satu sumber).
- `TokenSelectorModal`: pencarian (nama/simbol/CA), daftar populer, saldo user, validasi CA, virtualisasi, state loading/empty/error; sumber token list dari Jupiter token API via server route (cache) bila belum ada.

### T3 — Create Token
- Pecah menjadi wizard 3 langkah (Details → Options → Review & Create) dengan state sederhana + zod (jangan menambah `react-hook-form`, R8). Ringkasan biaya transparan (komponen fee dari kode: base, field opsional, security options) dihitung dari fungsi murni yang **dites**.
- **Supply & decimals pakai BigInt** (SEC-12): parse string desimal ke unit terkecil tanpa float; tolak notasi ilmiah/negatif/di luar batas u64; tes batas (1, 1e9, u64 max, desimal berlebih).
- Upload logo: pratinjau, validasi tipe/ukuran client + server (fase 01), sesi wallet (`signMessage`) sekali; progres & retry; error generik ramah.
- Ganti semua `alert()`; hasil sukses menampilkan `AddressChip` mint/ATA, `TxLink`, tombol "Add liquidity" (ke `/app/liquidity?mint=…`) dan "Open in scanner".
- Fee receiver dari env (fase 02). Jangan menambah opsi on-chain baru.

### T4 — Liquidity (monolit 1.454 baris)
- **Baca seluruhnya dulu** dan buat `docs/reports/PROMPT-07-LIQUIDITY-MAP.md`: peta state, efek, alur transaksi, pemanggilan SDK.
- Pecah ke `src/features/liquidity/` (`PoolPicker`, `AddLiquidityForm`, `RemoveLiquidityForm`, `PositionsList`, `PoolStats`, hooks `usePool`, `usePositions`, util murni `math.ts`, `slippage.ts`) dengan perilaku identik. Tiap potongan ≤ 250 baris. Util murni punya tes (perhitungan rasio, min amount, slippage).
- **Opsi lock LP (GH-S12)**: sembunyikan kontrolnya; tampilkan Banner info "LP lock is not available yet (requires an audited escrow program)". `lockLpTokens` tetap guard (jangan diaktifkan).
- Pesan error Raydium dipetakan lewat `errors/solana.ts`. Tidak ada `alert`. Ringkasan transaksi sebelum tanda tangan (token in/out, minimum, fee jaringan estimasi).

### T5 — Burn LP
- Pertahankan guard (cek mint authority pool Raydium CPMM), decimals nyata. Tambahkan: Dialog konfirmasi dengan **ketik "BURN"** + ringkasan (jumlah LP, persentase posisi, "irreversible"), daftar `BURN_WARNINGS` (konstanta) ditampilkan; tombol destruktif nonaktif sampai konfirmasi benar. Konversi jumlah ke raw **BigInt** (hindari `Math.floor(x * 10**d)` float — baris ±194); tes untuk jumlah desimal panjang.
- Setelah sukses: `TxLink`, refresh posisi, toast.

### T6 — Konsistensi
- Semua halaman memakai `PageHeader`, `Card/Panel`, `Banner` (peringatan jaringan: bila wallet di network berbeda dari app → Banner & nonaktifkan tombol transaksi dengan alasan).
- `NetworkPill` menampilkan network; tombol transaksi mengecek `isMainnet` untuk menampilkan peringatan "Mainnet — real funds".

## Larangan
- ❌ Jangan mengirim transaksi mainnet. ❌ Jangan membuat ATA/akun atas dana user tanpa persetujuan eksplisit di UI. ❌ Jangan menandatangani apa pun di server. ❌ Jangan mengaktifkan `lockLpTokens`. ❌ Jangan mengubah alamat fee wallet. ❌ Jangan menghapus guard Burn LP. ❌ Jangan refactor `src/lib/dex/raydium.ts` kecuali bug terbukti (catat jika ada).

## Acceptance Criteria
1. Tes baru hijau: fee derivation & override klien, parsing supply BigInt, burn raw amount BigInt, error mapper, `useTokenBalances` (1 panggilan RPC per program — assert jumlah panggilan pada mock), slippage/price-impact util, liquidity math.
2. `grep -rn "alert(" src` → 0. `grep -rn "style={{" src/components/swap src/features src/app/\(app\)` → hanya nilai dinamis yang diberi komentar; jumlah turun dari 243 → laporkan.
3. Tidak ada file > 400 baris di `src/features/**`, `src/components/swap/**`, `src/app/(app)/app/{create-token,liquidity,burn-lp}/**`.
4. Bukti tes fee on-chain/simulasi, atau status `NOT VERIFIED ON-CHAIN` + instruksi manual. **Tidak boleh** menulis "fee works" tanpa bukti.
5. Screenshot tiap halaman (375/1280) di `docs/reports/screens/07/`; alur Swap/Create/Liquidity/Burn dapat diselesaikan di devnet (log hash tx devnet di laporan).
6. Quality Gate hijau.

## Output
`docs/reports/PROMPT-07-REPORT.md`, `PROMPT-07-LIQUIDITY-MAP.md`, tautan dokumen Jupiter yang dirujuk + tanggal.
