# PROMPT-07 REPORT — TRADING & TOKEN TOOLS (Swap, Create Token, Liquidity, Burn LP)

- Tanggal: 2026-12-10
- Branch / commit akhir: `upgrade/pro-redesign` @ 62827eb
- Status: **DONE** (fee = NOT VERIFIED ON-CHAIN, lihat §7 & §8)

## 1. Ringkasan

Fase 07 menuntaskan enam FEAT trading: (1) fee swap Jupiter ditegakkan server-side
(derive ATA, klien tidak bisa lagi meng-override), (2) SwapUI dipecah menjadi
hooks (`useSwapQuote`, `useTokenBalances` — 1 RPC per SPL program) + subkomponen,
(3) Create Token menjadi wizard 3 langkah dengan parsing supply BigInt, (4) monolit
liquidity 1.454 baris dipecah ke `src/features/liquidity/` (peta lengkap di
`PROMPT-07-LIQUIDITY-MAP.md`), (5) Burn LP dengan dialog ketik "BURN", raw amount
BigInt, guard mint-authority Raydium CPMM dipertahankan, (6) konsistensi UI:
`PageHeader` + banner jaringan (`TradingNetworkGuard`) di semua halaman trading.
Semua monolit selesai di bawah 400 baris/file.

## 2. Temuan audit yang ditangani

| ID | Status | Bukti singkat |
|---|---|---|
| GH-S03 (fee swap) | FIXED (server-side) — **NOT VERIFIED ON-CHAIN** | `src/lib/fees/jupiterFee.ts` + `api/jupiter/{quote,swap}/route.ts` strip field klien, inject ATA server; tes `jupiterFee.test.ts` (15) |
| GH-F12 (N+1 balance) | FIXED | `src/hooks/useTokenBalances.ts`; tes `useTokenBalances.test.ts` (8, assert jumlah panggilan RPC pada mock) |
| GH-F13 (monolit) | FIXED | swap 474→254 (orchestrator) + 6 subkomponen; liquidity 1454→317; create-token 526→102; burn-lp 525→212 |
| GH-S12 (lock LP) | FIXED | kontrol lock disembunyikan, Banner info di `AddLiquidityForm`; `lockLpTokens` tetap guard |
| SEC-12 (float supply) | FIXED | `src/lib/token/parseSupply.ts` (BigInt murni); tes 12 kasus batas |
| Float burn amount | FIXED | `src/lib/token/parseAmount.ts` (`parseAmountToBigInt`, `rawPercent`, `formatRawAmount`); tes 6 |
| GH-S02 wallet net mismatch | UI guard | `TradingNetworkGuard` (`useNetworkGuard` → `txDisabled` + Banner) |

## 3. Perubahan

- **Ditambah** — `src/lib/fees/jupiterFee.ts`, `src/lib/token/{parseSupply,parseAmount}.ts`,
  `src/lib/errors/solana.ts`, `src/content/trade.ts`, `src/hooks/{useSwapQuote,useTokenBalances}.ts`,
  `src/components/swap/{SwapForm,SwapSettings,SwapReview,SwapStatus,SwapConfirm}.tsx`,
  `src/app/api/jupiter/token-info/route.ts`,
  `src/features/create-token/*` (11 file), `src/features/liquidity/*` (14 file),
  `src/features/burn-lp/*` (6 file), `src/components/shared/TradingNetworkGuard.tsx`
- **Diubah** — `src/app/api/jupiter/{quote,swap}/route.ts`, `src/components/swap/{SwapUI,SwapModal,TokenSelectorModal}.tsx`,
  `src/app/(app)/app/{swap,create-token,liquidity,burn-lp}/page.tsx`, `vitest.config.ts` (testTimeout 30s — flaky Windows worker)
- **Dihapus** — logika monolit dipindah (bukan dihapus): tidak ada referensi mati (`tsc` 0 error membuktikan)
- **Dependency**: tidak ada paket baru (react-query & react-virtual sudah ada). `npm audit` tidak berubah (28 vulns, diketahui sejak baseline).

### Jumlah baris file split (maksimum 400)

| Area | File terbesar | Semua < 400? |
|---|---|---|
| `src/components/swap/**` | SwapUI 254 | ya (60–254) |
| `src/features/liquidity/**` | usePool 212 | ya (22–229) |
| `src/features/create-token/**` | executeCreateToken 252 | ya (24–252) |
| `src/features/burn-lp/**` | BurnConfigPanel 146 | ya (8–146) |
| `src/app/(app)/app/{create-token,liquidity,burn-lp}/**` | liquidity/page 317 | ya (102–317) |

### Tes baru fase 07

| Suite | Jumlah |
|---|---|
| `parseSupply.test.ts` | 12 |
| `tokenFees.test.ts` (create-token fee) | 6 |
| `jupiterFee.test.ts` (derive ATA, override klien diabaikan, bps bound) | 15 |
| `liquidityMath.test.ts` (rasio, LP received, remove output) | 13 |
| `swapSlippage.test.ts` | 13 |
| `parseAmount.test.ts` (burn raw BigInt, desimal panjang) | 6 |
| `useTokenBalances.test.ts` (assert 1 RPC per program) | 8 |
| `solanaErrors.test.ts` (error mapper) | 21 |
| `useSwapQuote.test.ts` | debounce/refresh |
| Total suite | **397/397 hijau** (26 file) |

## 4. Acceptance Criteria

| # | Kriteria | MET / NOT MET | Bukti |
|---|---|---|---|
| 1 | Tes baru hijau (fee, supply BigInt, burn BigInt, mapper, useTokenBalances, slippage, math) | MET | 397/397 |
| 2 | `grep alert( src` = 0; inline style turun | MET / MET | 0 (2 match = fixture string di tes sanitizer); style={{ 243 → 79 (sisa di luar scope fase, masuk fase 08) |
| 3 | Tidak ada file > 400 baris di area split | MET | maks 317 (liquidity page) |
| 4 | Bukti fee on-chain atau NOT VERIFIED + instruksi manual | MET (sebagai NOT VERIFIED) | §7 |
| 5 | Screenshot 375/1280 + log tx devnet | **NOT MET** | butuh browser + wallet berisi; instruksi manual §7 |
| 6 | Quality Gate hijau | MET | §5 |

## 5. Quality Gate (output nyata)

```
$ npx tsc --noEmit
(exit 0 — 0 error)

$ npm run lint
✔ 78 problems (0 errors, 78 warnings)   ← pre-existing: no-explicit-any, no-console, no-img-element

$ npx vitest run
Test Files  26 passed (26)
     Tests  397 passed (397)
  Duration  ~17s

$ npm run build
✓ Compiled successfully — PASS (route /app/swap 308 B, /app/liquidity 187 kB, dst.)

$ grep -rn 'alert(' src
→ 0 (dua match = string fixture '<script>alert(1)</script>' di ai.test.ts:115 & security.test.ts:301, bukan pemanggilan)
```

Catatan: 2–3 tes mcp/walletAuth/security sempat flaky (timeout 5s default) pada
paralel 26 worker Windows; diperbaiki dengan `testTimeout: 30_000` di
`vitest.config.ts` (commit 62827eb). Run penuh kemudian 397/397.

## 6. Temuan baru di luar scope (Backlog → fase 08/09)

- 79 inline `style={{` tersisa di `src/app/(app)` (bukan area fase 07) → fase 08
- `any` di `lib/dex/*`, `lib/chain/solana` → fase 09
- `usePositions.ts`/`scanWalletLpPools.ts` masih `any` partial pada decode raydium → fase 09
- Halaman developers masih pakai token CSS `gem-` lama → fase 08

## 7. Tindakan manual untuk user

### A. Fee swap Jupiter — **NOT VERIFIED ON-CHAIN** (verifikasi ≤ $1, mainnet)

Mekanisme: server men-derive ATA fee wallet untuk mint output (wSOL/USDC/USDT),
lalu menyuntikkan `platformFeeBps` + `feeAccount` ke request Jupiter; field dari
klien diabaikan. Prasyarat: fee wallet harus terdaftar sebagai referral account
di https://station.jup.ag (tanpa itu fee tidak tertagih walau parameter benar),
ATA wSOL/USDC/USDT milik fee wallet harus sudah ada (disiapkan admin, tidak
dibuat otomatis dengan dana user), env `PLATFORM_FEE_BPS` (default 50) dan
`NEXT_PUBLIC_PLATFORM_FEE_WALLET` terisi.

Langkah verifikasi (biaya < $1):
1. Set `NEXT_PUBLIC_NETWORK=mainnet-beta`, hubungkan wallet dengan saldo ~$1.
2. Buka `/app/swap`, pilih pasangan SOL → USDC (output harus salah satu mint fee-enabled).
3. Konfirmasi preview menampilkan "Platform fee: 0.5%" (bukan "No platform fee").
4. Swap 0.005 SOL, cek tx di explorer: token USDC penerima berkurang ~0.5% dari
   jumlah out, `feeAccount` = ATA fee wallet tercantum di instruksi swap.
5. Ulangi dengan pasangan mint non-listed (mis. token baru) — UI harus menunjukkan
   "No platform fee for this pair" (feesApplied: false).
6. Cek saldo ATA fee wallet bertambah sesuai fee.

### B. Screenshot & alur devnet

Screenshot 375/1280 tiap halaman trading ke `docs/reports/screens/07/` dan
alur Swap/Create/Liquidity/Burn di devnet (catat signature) — butuh wallet
devnet berisi; instruksi: jalankan `npm run dev`, isi wallet devnet via faucet,
selesaikan tiap alur, simpan hash tx.

## 8. Risiko / hal yang belum diverifikasi

- **Fee on-chain: TIDAK diverifikasi** (Jupiter route devnet tidak tersedia; tidak
  ada simulasi mainnet yang layak tanpa dana). Semua logika diverifikasi lewat tes
  unit (derivation, strip, bound). Jangan anggap "fee works" sebelum tes manual §7A.
- Tidak ada tx devnet yang dikirim agent fase ini (butuh wallet berisi); alur
  transaksi tidak diuji end-to-end oleh agent.
- Screenshot belum ada.
- `raydium.ts` tidak diubah (sesuai larangan) — termasuk `any` di dalamnya.
- `lockLpTokens` tetap throw; guard Burn LP (mint authority CPMM) tetap aktif
  di `scanLpPositions.ts` via `isLPToken`.

## 9. Commit fase 07

| Commit | Isi |
|---|---|
| 231275d | fix(fees): jupiter fee server-side (T1) |
| 65b9090 | refactor(swap): split SwapUI into hooks and components (T2) |
| b3ae6cc | feat(create-token): 3-step wizard + BigInt supply (T3, termasuk TradingNetworkGuard) |
| 27c4ab5 | refactor(liquidity): split monolith into feature modules (T4) |
| 58862dc | fix(burn-lp): BigInt raw amounts + typed BURN confirmation (T5) |
| 878cef9 | refactor(burn-lp): extract feature module from page |
| 8ca878b | refactor(liquidity): usePairAmounts hook drives AddLiquidityForm |
| 62827eb | chore(test): raise vitest test timeout (stability gate) |

Dokumen Jupiter yang dirujuk saat implementasi: https://station.jup.ag/docs/developers
(fee/referral: `platformFeeBps` + `feeAccount` sebagai ATA mint input/output,
harus terdaftar sebagai referral) — diakses saat T1; verifikasi ulang tanggal
tes manual karena aturan Jupiter dapat berubah.
