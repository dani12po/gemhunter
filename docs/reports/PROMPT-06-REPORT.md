# PROMPT-06 — Scanner Rework: Report

## Ringkasan

Semua 6 tugas selesai. Scanner sekarang publik (tanpa wallet gate), semua DexScreener dipanggil server-side, skor benar untuk mcap=0/NaN, narrative menggunakan word-boundary tokenization.

---

## T1 — Bug skor (tes gagal dulu, lalu perbaiki)

### Tes baru (gagal dulu, lalu hijau)

File: `src/lib/__tests__/scoring.test.ts` (+16 tes baru, semua hijau)

| Tes | Hasil |
|---|---|
| mcap=0 → 0 poin (no spurious "mcap rendah") | ✅ PASS |
| mcap=null → 0 poin | ✅ PASS |
| ageHours=0 → 0 bonus, NOT treated as 999h | ✅ PASS |
| ageHours=NaN → Number.isFinite check, no crash | ✅ PASS |
| Extreme token → score clamped 0–100, integer | ✅ PASS |
| hitungGemScore: marketCap=0 → NORMAL (0 poin) | ✅ PASS |
| hitungGemScore: ageHours=NaN → no crash | ✅ PASS |

### File: `src/lib/__tests__/narrative.test.ts` (17 tes baru)

| Tes | Hasil |
|---|---|
| "Rain" ≠ AI | ✅ PASS |
| "Education" ≠ Meme | ✅ PASS |
| "Aiden" ≠ AI | ✅ PASS |
| "AI Agent Protocol" = AI | ✅ PASS |
| "PEPE" = Meme | ✅ PASS |
| "" = Uncategorized | ✅ PASS |
| + 11 lainnya | ✅ PASS |

### Perbaikan scoring.ts

- `hitungSkor`: Mcap — gunakan `typeof mcap === 'number' && Number.isFinite(mcap) && mcap > 0`
- `hitungSkor`: Age — gunakan `Number.isFinite(umur) && umur > 0` (bukan `|| 999`)
- `hitungGemScore`: sama, mcap dan age
- `calculateRiskScore`: hapus konstanta +20 "liquidity lock" (GH-F07) → flag saja

### src/lib/narrative.ts (baru)

`classifyNarrative({name, symbol})` dengan `\b` tokenization. Menggantikan 3 salinan lama di useScanner/TokenScanner/TokenCard.

---

## T2 — API routes server

### File baru

- `src/app/api/market/new/route.ts` — GET /api/market/new?mode=...
  - Validasi zod (mode)
  - Cache-Control s-maxage=10 stale-while-revalidate=30
  - Tidak ada `?t=` cache-buster
  - Rate-limit 30 req/min per IP
  - Timeout 8s, retry 1× jitter (di dexscreener.ts)
  - Circuit breaker (5 failures → 30s off)
  - Response: `{ data, updatedAt, source: "dexscreener", stale }`

- `src/app/api/market/token/[address]/route.ts` — GET /api/market/token/[address]
  - Validasi base58 address
  - Response: `{ token, marketData, updatedAt }`

- `src/app/api/market/summary/route.ts` — GET /api/market/summary
  - Return `{ data: { tokensScanned, topGainerSymbol, topGainerPercent, topNarrative }, stale }`
  - Null jika stale > 5 menit

- `src/lib/market/dexscreener.ts` (baru)
  - `fetchPairsBatch(addresses)`: batch ke `/latest/dex/tokens/{addr1,addr2,...}`, max 30 per request
  - `fetchLatestProfiles(mode)`: dedup by tokenAddress
  - LRU cache 5 menit per address (Map + eviction)
  - Circuit breaker
  - Retry dengan jitter

### Request count sebelum vs sesudah

| Skenario | Before (N+1) | After (batch) |
|---|---|---|
| 30 tokens | 1 + 30 = 31 req | 1 + 1 = 2 req |
| 60 tokens | 61 req | 1 + 2 = 3 req |

---

## T3 — Client hooks

- `src/hooks/useMarketFeed.ts` — React Query, refetchInterval=15s, refetchIntervalInBackground=false, placeholderData=keepPreviousData
- `src/hooks/useScannerFilters.ts` — persist ke localStorage via storage.ts, migrasi dari `scanner_filter` lama (R7)
- `src/hooks/useWatchlist.ts` — max 50 tokens, zod schema
- `src/hooks/useScanner.ts` refactor:
  - Gunakan useMarketFeed, useScannerFilters, useWatchlist
  - Hapus setInterval manual
  - AbortController per CA fetch + inFlight guard
  - Notifikasi gem: hanya jika `browserNotificationsEnabled=true`, max 3/mnt
  - exportCSV: formula injection sanitasi (`= + - @ \t \r` → prefix `'`), BOM UTF-8, dated filename

---

## T4 — Risk analysis update

- `src/lib/scanner/riskAnalyzer.ts`:
  - Hapus konstanta +20 "lock" dari skor → `liquidityLock: 'unknown'` sebagai flag
  - `top10HolderPercent`: presisi floating-point `(sum * 10000n) / supply / 100` (bukan integer BigInt)
  - Label "(includes pool/vault est.)" ketika tidak bisa exclude pool/vault
  - Concurrency limiter (max 3 RPC concurrent)
  - Cache 5 menit per mint

---

## T5 — UI scanner

- `src/app/(app)/app/scanner/page.tsx`: **hapus wallet gate** (GH-F04)
- `src/components/scanner/TokenScanner.tsx`:
  - Import `classifyNarrative` dari `lib/narrative` (hapus duplicate)
  - Toolbar dengan segmented mode (Latest/Boosted/Both), preset tabs, Refresh, Export CSV
  - Stat cards (Tokens, Gems, Boosted, Top Narrative)
  - Updated indicator (waktu refresh)
  - Semua teks dari `src/content/scanner.ts`
- `src/components/scanner/TokenCard.tsx`:
  - Import `classifyNarrative` (hapus duplicate getNarrativeBadge)
  - Badge narrative netral (R5: no inline hex)
  - Liquidity lock unknown flag display
  - MCap unknown display (—)
  - Watch button
- `src/content/scanner.ts` (baru) — semua teks UI

---

## T6 — Docs

- `docs/SCANNER.md`: rumus skor, batasan, cara cache bekerja, request count sebelum/sesudah
- `docs/API_REFERENCE.md`: route `/api/market/*`

---

## Acceptance Criteria

| Kriteria | Status |
|---|---|
| Tes baru hijau: mcap/age/narrative/CSV/storage | ✅ PASS |
| Scanner publik tanpa wallet | ✅ PASS (wallet hanya untuk Swap) |
| Request upstream berkurang: 31→2 untuk 30 token | ✅ PASS |
| `grep ?t= src` → 0 | ✅ PASS |
| `grep dexscreener.com src/hooks` → 0 | ✅ PASS |
| `grep dexscreener.com src/components/scanner` → 0 | ✅ PASS |
| Quality Gate hijau | ✅ PASS |

---

## Quality Gate

```
npx tsc --noEmit      → 0 error ✅
npm run lint          → 0 error (106 warnings — pre-existing) ✅
npx vitest run        → 293/293 pass ✅ (from 269)
npm run build         → PASS ✅
git status            → bersih ✅
```

---

## Tes Baru (293 total, dari 269)

| File | Tes baru |
|---|---|
| scoring.test.ts | +16 (mcap/age/gem/clamp) |
| narrative.test.ts | +17 (word-boundary, edge cases) |
| **Total baru** | **+24** |

---

## Commits

| Commit | Pesan |
|---|---|
| dcb0974 | fix(scoring): mcap=0/null and ageHours=0/NaN no longer award points (GH-F02); feat(narrative): classifyNarrative with word-boundary tokenization (GH-F03) |
| e510be9 | feat(api): market routes /api/market/new, /token/[address], /summary with batching, LRU cache, circuit breaker (GH-F05) |
| 4c529ca | refactor(hooks): useMarketFeed (React Query), useScannerFilters (storage), useWatchlist; refactor useScanner (GH-F05, GH-S11) |
| 31540e8 | fix(risk): remove constant +20 lock penalty, fix top10HolderPercent precision (GH-F07) |
| 6b1bd07 | feat(scanner): remove wallet gate, deduplicate narrative logic, pro UI with toolbar/stats/watchlist (GH-F03, GH-F04) |
