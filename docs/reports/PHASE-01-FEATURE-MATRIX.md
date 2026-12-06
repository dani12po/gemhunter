# PHASE 01 — Feature Matrix

Status: WORKING (terverifikasi dari kode, build PASS), PARTIAL (jalan dengan cacat), BROKEN (logika salah), UNVERIFIED (tidak bisa dikonfirmasi tanpa runtime/API key).

| # | Fitur | Entrypoint | Data source | Status | Risiko utama | Test coverage | Rekomendasi |
|---|---|---|---|---|---|---|---|
| 1 | Token scanner real-time | `/` → `dashboard/scanner/page.tsx` → `useScanner` | DexScreener profiles/boosts | WORKING | Rate-limit (50–150 req / 15 s tanpa cache/backoff); tidak ada cleanup overlap scan | 0 | cache + backoff + interval adaptif |
| 2 | Boosted tokens mode | mode `boosted`/`both` di `useScanner` | DexScreener `token-boosts/latest/v1` | WORKING | token boosted di-scan dua kali (fetchBatch allProfiles + boosted) | 0 | dedup by address |
| 3 | "Pump.fun graduated" source | `useScanner` (`API_PUMPFUN_GRADUATED`) | **URL sama dengan latest profiles** | BROKEN (sumber fiktif) | Klaim fitur yang tidak ada | 0 | hapus konstanta atau integrasi API nyata |
| 4 | Scoring 0-100 + Gem label + red flags | `lib/scoring.ts` | derived | WORKING | bobot tak terkalibrasi; `top10HolderPercent` integer division | 0 | unit test + kalibrasi |
| 5 | Risk on-chain (mint/freeze authority, top10) | `lib/scanner/riskAnalyzer.ts` | RPC | WORKING | RPC per token tiap scan (berat); fallback flags `[!] Gagal verifikasi` | 0 | batch/cache, devnet awareness |
| 6 | Filter + preset (gem/safe/degen/narrative/custom) | `TokenScanner` + `PRESETS` | local | WORKING | `Record<string, any>`; filter tidak memvalidasi bentuk | 0 | typed preset |
| 7 | Persist tokens/filter (localStorage) | `useScanner` | localStorage | PARTIAL | parse error ditelan; tulis tiap 15 s; tanpa cap quota | 0 | try/catch feedback + debounce |
| 8 | Notifikasi gem baru | `useScanner` (Notification API) | browser | PARTIAL | threshold skor **80** (README klaim 70); request permission tanpa gesture (diblok browser) | 0 | sesuaikan README/gesture |
| 9 | CSV export | `useScanner.exportCSV` | state | PARTIAL | tanpa escaping koma/kutip/formula (`=`,`+`,`-`,`@`) → CSV injection | 0 | RFC4180 escaping |
| 10 | CA search (paste mint address) | `useScanner.fetchTokenByCA` + DexScreener search | DexScreener | WORKING | regex longgar; fallback search ambil pairs[0] saja | 0 | validasi ketat |
| 11 | Wallet connect (Phantom/Solflare) | `SolanaProvider` | wallet adapter | WORKING | default **mainnet** saat env kosong; extrnode public RPC | 0 | default devnet + banner |
| 12 | Network detection (genesis hash) | `useWalletNetwork` | RPC | WORKING | — | 0 | — |
| 13 | Swap via Jupiter | `SwapModal` → `SwapUI` | Jupiter swap v1 API | WORKING | lihat #14/#15/#16 | 0 | — |
| 14 | Swap ke token scanner (decimals) | `SwapUI` `initialToToken` | — | **BROKEN (data)** | `decimals: 6` hardcode untuk token apa pun → jumlah/rate salah | 0 | fetch decimals via getMint/Jupiter list |
| 15 | Custom token di modal swap | `TokenSelectorModal` | tokens.jup.ag + DexScreener | PARTIAL | decimals default 6; endpoint `token/{mint}` UNVERIFIED | 0 | verifikasi endpoint |
| 16 | Jupiter API key | `NEXT_PUBLIC_JUPITER_API_KEY` | — | PARTIAL | key terekspos ke bundle client | 0 | proxy server-side |
| 17 | Platform fee 0.5% | constants + SwapUI | — | WORKING (jika wallet terdaftar di Jupiter Station) | wallet penerima hardcode; aktivasi referral UNVERIFIED | 0 | verifikasi + env server-side |
| 18 | Quote debounce/refresh 30 s | `SwapUI` | Jupiter | WORKING | quote bisa stale hingga 30 s saat idle; `otherAmountThreshold` melindungi output min | 0 | — |
| 19 | Riwayat swap | `SwapUI` state | memory | PARTIAL | hilang saat refresh; link Solscan selalu mainnet | 0 | suffix cluster + localStorage |
| 20 | Create pool Raydium CPMM | `/liquidity` → `executeCreatePool` | RPC + Raydium API | WORKING (mainnet), UNVERIFIED (devnet fee-config availability) | compute budget 1M CU; multi-tx loop 2 s | 0 | — |
| 21 | Add liquidity | `/liquidity` → `executeAddLiquidity` | RPC | WORKING | hanya `inputAmount` bnA dipakai (bnB dihitung tapi diteruskan via amountB string); slippage 1% fix | 0 | review param SDK |
| 22 | Remove liquidity | `/liquidity` → `executeRemoveLiquidity` | RPC | WORKING | — | 0 | — |
| 23 | Deteksi posisi LP wallet | `/liquidity` `scanWalletLpPools` | RPC | WORKING | — | 0 | — |
| 24 | Lock LP | `/liquidity` + `raydium.lockLpTokens` | on-chain | **BROKEN/DANGEROUS** | transfer LP ke PDA SystemProgram — tidak bisa ditarik kembali | 0 | hapus atau pakai lock program nyata |
| 25 | Create SPL token + Metaplex metadata | `/create-token` | RPC + Pinata | WORKING | supply float→BigInt; teks UI klaim "Mainnet" hardcode | 0 | parsing string supply |
| 26 | Upload logo + metadata IPFS | `/api/upload` | Pinata | WORKING (butuh key) | tanpa auth/validasi server/timeout; abuse quota | 0 | validasi + auth |
| 27 | Revoke mint/freeze, immutable metadata | `/create-token` | on-chain | WORKING | — | 0 | — |
| 28 | Burn LP | `/burn-liquidity` | RPC | **BROKEN/DANGEROUS** | semua token dianggap LP; decimals 6 hardcode; tombol mock token di produksi | 0 | lihat SECURITY-01 |
| 29 | Create mock LP token (testing) | `/burn-liquidity` | on-chain | HARUS DIHAPUS | ter-ship ke produksi, menghabiskan SOL user | 0 | hapus |
| 30 | Header/nav + network badge | `Header.tsx` | — | WORKING | — | 0 | — |
| 31 | Error boundary | `ErrorBoundary.tsx` | — | WORKING | hanya membungkus scanner, tidak di setiap route | 0 | per-route boundary |
| 32 | Loading/empty/error states | TokenScanner, liquidity, burn | — | PARTIAL | ada skeleton & empty state; swap `~$0` placeholder USD tidak pernah dihitung | 0 | hitung USD via price |
| 33 | Responsive | CSS `desktop-nav`/hamburger, grid | — | PARTIAL | grid 2 kolom burn page tanpa media query (mungkin overflow mobile) | 0 | audit responsive nyata |
| 34 | Multi-chain (Base) | — (klaim di package.json description) | — | **TIDAK ADA** | README/description menyesatkan | 0 | hapus klaim / impl di fase 04 |

Ringkasan: 16 WORKING, 9 PARTIAL, 4 BROKEN/DANGEROUS (3, 14, 24, 28), 1 fitur fiktif (34), sisanya UNVERIFIED kecil. Test coverage: **nol untuk semua fitur**.
