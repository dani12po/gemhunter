# PHASE-05: Intelligence Domains & Terminal UX

**Branch:** `upgrade/pro-redesign`  
**Completed:** 2026-12-09  
**Status:** ✅ Done

---

## Objective

Build the first vertical slices of the Intelligence Engine UX — domain pages backed by real data sources, stub pages for planned domains, a score breakdown component, and navigation updates.

---

## What Was Built

### SLICE 1 — Token Intelligence Page

**File:** `src/app/(app)/app/token/[address]/page.tsx`

Dynamic route at `/app/token/[address]`. Fetches from `/api/market/token/[address]`.

Sections:
- **Token header**: symbol, name, `TokenAvatar`, `NetworkPill`, `AddressChip`.
- **Price panel**: USD price, 5m/1h/24h change with sign + color, liquidity, volume, market cap.
- **Data freshness**: source (DexScreener), `StaleDataBadge` with timestamp.
- **Risk report**: mint authority, freeze authority, top-10 holder %, liquidity lock (always `unknown`).
- **Red flags list**: each flag displayed as a text item.
- **Actions**: Swap button linking to `/app/swap?inputMint=address`.
- **Score breakdown**: see SLICE 5.
- States: loading skeleton, token-not-found `EmptyState`, EVM banner, generic `ErrorState` + retry.

**TokenCard update:** Added "Detail" link in `src/components/scanner/TokenCard.tsx` pointing to `/app/token/[address]`. Scanner logic unchanged.

### SLICE 2 — Wallet Intelligence

**Files:**
- `src/app/(app)/app/wallet/page.tsx` — landing with address input.
- `src/app/(app)/app/wallet/[address]/page.tsx` — wallet detail.
- `src/app/api/wallet/[address]/route.ts` — API route.

API route:
- `GET /api/wallet/[address]`
- Validates: EVM → 422 `CHAIN_NOT_SUPPORTED`; invalid base58 → 400; Solana → fetch balances.
- Calls `SolanaAdapter.getNativeBalance` + `getTokenBalances`.
- Returns `{ nativeBalance: { lamports, sol }, tokenBalances, provenance, chain }`.
- Rate limit: 20/min/IP via existing in-memory rate limiter.
- Added `'wallet/address': { max: 20, windowMs: 60_000 }` to `rateLimits.ts`.

Page sections:
- Wallet header with `AddressChip`, `NetworkPill`.
- SOL balance (shows `EmptyState` if 0).
- SPL token holdings table with mint address, amount, decimals.
- Data freshness: source, timestamp.
- Disclaimer: balances only, no history or portfolio value.

### SLICE 3 — Market Intelligence Overview Update

**File:** `src/app/(app)/app/page.tsx`

Changes:
- Added "View all tokens →" link beside the market pulse section header (links to `/app/scanner`).
- Changed the null-data fallback from a plain `<p>` to `<ErrorState>` with retry, so a failed or empty summary shows a proper error state rather than silent text.

Existing behavior preserved: pulse uses `/api/market/summary`, `StaleDataBadge`-style freshness, watchlist, activity, quick actions.

### SLICE 4 — Stub Pages for Planned Domains

Three stub pages with `Banner variant="info"`:

| Route | File | Message |
|-------|------|---------|
| `/app/defi` | `src/app/(app)/app/defi/page.tsx` | DeFi Intelligence — Planned |
| `/app/opportunities` | `src/app/(app)/app/opportunities/page.tsx` | Opportunity Intelligence — Planned |
| `/app/research` | `src/app/(app)/app/research/page.tsx` | Research & News — Planned |

**Navigation update** (`src/components/layout/AppShell.tsx`):
- Added `Wallet`, `Landmark` (DeFi), `Rocket` (Opportunities), `Newspaper` (Research) icons from lucide-react.
- Added `badge?: string` field to `NavItem` interface.
- Added items to Intelligence nav group: Wallet (`/app/wallet`), DeFi (`/app/defi`, badge: 'Planned'), Opportunities (`/app/opportunities`, badge: 'Planned'), Research (`/app/research`, badge: 'Planned').
- Badge rendered as small pill beside the label in expanded sidebar.

### SLICE 5 — Score Breakdown Component

**File:** `src/components/intelligence/ScoreBreakdown.tsx`

Props: `{ token: TokenData }` — calls `calculateOpportunityScore` and `calculateRiskScore` internally.

Displays:
- Opportunity Score (0-100) + confidence badge + reasons list + missingData badges.
- Risk Score (0-100) + confidence badge + reasons list + missingData badges.
- Disclaimer banner: "Scores are heuristic indicators, not investment advice."
- Never labels tokens as 'SAFE', 'GEM', or 'guaranteed'.

Used in token detail page.

### Documentation

**`docs/INTELLIGENCE_DOMAINS.md`**: Domain A–G status table (implemented/partial/planned) with capability notes.

---

## Tests Added

**File:** `src/lib/__tests__/intelligence.test.ts` (13 tests)

| Describe | Tests |
|----------|-------|
| ScoreBreakdown scoring logic | 5 tests: required fields, missingData content, no SAFE/GEM/guaranteed text |
| detectAddressNamespace — wallet API boundary | 4 tests: Solana/EVM/invalid/short |
| Wallet API route handler | 4 tests: Solana 200, EVM 422, invalid 400, RPC failure 503 |

---

## Files Changed

| File | Change |
|------|--------|
| `src/app/(app)/app/token/[address]/page.tsx` | New — token detail page |
| `src/app/(app)/app/wallet/page.tsx` | New — wallet landing |
| `src/app/(app)/app/wallet/[address]/page.tsx` | New — wallet detail page |
| `src/app/(app)/app/defi/page.tsx` | New — DeFi stub |
| `src/app/(app)/app/opportunities/page.tsx` | New — Opportunities stub |
| `src/app/(app)/app/research/page.tsx` | New — Research stub |
| `src/app/api/wallet/[address]/route.ts` | New — wallet API route |
| `src/components/intelligence/ScoreBreakdown.tsx` | New — score breakdown component |
| `src/components/layout/AppShell.tsx` | Updated — new nav items + badge support |
| `src/components/scanner/TokenCard.tsx` | Updated — Detail link added |
| `src/app/(app)/app/page.tsx` | Updated — View all tokens link + ErrorState for null summary |
| `src/lib/security/rateLimits.ts` | Updated — wallet/address rate limit entry |
| `src/lib/__tests__/intelligence.test.ts` | New — 13 tests |
| `docs/INTELLIGENCE_DOMAINS.md` | New — domain status matrix |
| `docs/evolution-reports/PHASE-05-INTELLIGENCE.md` | New — this report |

---

## Quality Gate Results

```
npx tsc --noEmit   → 0 errors
npm run lint        → 0 errors (89 warnings, all pre-existing)
npx vitest run      → 577 tests pass (37 test files; +13 new tests)
```

---

## Limitations & Known Issues

- **Wallet data:** Only Solana mainnet-beta via public RPC. The public endpoint has aggressive rate limits; in production, `NEXT_PUBLIC_SOLANA_RPC_URL` should be set to a dedicated node.
- **Token market value in wallet:** SPL token holdings show raw balances without USD value. Market value lookup requires a DexScreener call per mint, which would be expensive at scale; deferred to Phase 06.
- **EVM wallets:** Return 422 `CHAIN_NOT_SUPPORTED` as designed; EVM balance lookup via viem is planned but not wired to the wallet API yet.
- **Pre-existing build issue:** `/legal/risk`, `/legal/terms` pre-rendering failure (lucide-react barrel) is pre-existing and not caused by Phase 05.

---

## Commits

```
feat(intelligence): token detail page
feat(intelligence): wallet detail page + API
feat(intelligence): domain stub pages
feat(ui): score breakdown component
docs: intelligence domains matrix
```
