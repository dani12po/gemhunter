# PROMPT-06 — Scanner Rework: Plan

## Files to Change / Create
1. `src/lib/__tests__/scoring.test.ts` — add failing tests for mcap=0/null, ageHours=0/NaN, clamp
2. `src/lib/scoring.ts` — fix hitungSkor/hitungGemScore for mcap/age bugs
3. `src/lib/narrative.ts` (NEW) — classifyNarrative with word-boundary tokenization
4. `src/lib/__tests__/narrative.test.ts` (NEW) — narrative tests
5. `src/app/api/market/new/route.ts` (NEW) — GET /api/market/new
6. `src/app/api/market/token/[address]/route.ts` (NEW) — GET /api/market/token/[address]
7. `src/app/api/market/summary/route.ts` (NEW) — GET /api/market/summary
8. `src/lib/market/dexscreener.ts` (NEW) — batch fetch, LRU cache
9. `src/lib/market/summary.ts` — update stub with real fetch
10. `src/hooks/useMarketFeed.ts` (NEW) — React Query feed
11. `src/hooks/useScannerFilters.ts` (NEW) — filter state + storage
12. `src/hooks/useWatchlist.ts` (NEW) — watchlist localStorage
13. `src/hooks/useScanner.ts` — refactor to use new hooks, AbortController, exportCSV sanitize
14. `src/lib/scanner/riskAnalyzer.ts` — fix top10, remove +20 lock
15. `src/app/(app)/app/scanner/page.tsx` — remove wallet gate, pro UI
16. `src/components/scanner/TokenScanner.tsx` — replace narrative duplicate, pro UI
17. `src/components/scanner/TokenCard.tsx` — replace narrative duplicate, mobile card
18. `src/content/scanner.ts` (NEW) — all UI text
19. `docs/SCANNER.md` — update docs
20. `docs/API_REFERENCE.md` — add market routes

## Order / Risk
1. T1 first (failing tests → fixes) — scoring is used everywhere
2. T1 narrative lib — deduplicate from TokenScanner/TokenCard/useScanner
3. T2 API routes — depend on dexscreener.ts
4. T3 hooks — depend on API routes
5. T4 riskAnalyzer — independent, done before UI
6. T5 UI — final, uses all above
7. T6 docs

## Risks
- DexScreener batched endpoint: use `/latest/dex/tokens/{addr1},{addr2}` (comma-separated, up to 30)
- @tanstack/react-virtual already installed (from phase deps)
- Must not call DexScreener from browser — all calls go through /api/market routes
