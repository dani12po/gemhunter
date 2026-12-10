# P05 — Terminal Workspace: Monitoring Panels — Report

**Branch:** `upgrade/pro-redesign`
**Baseline before P05:** 786 tests, tsc 0 errors, build PASS, HEAD `1e47a67`
**State after P05:** 806 tests (all pass), tsc 0 errors, lint 0 errors (89 pre-existing warnings), build PASS.

## Pre-flight findings

- No terminal page, `src/components/terminal/`, or scheduler existed before P05 — all new.
- The three "Planned" stub pages (DeFi / Opportunities / Research) existed as advertised nav items; their routes are kept, but the nav no longer advertises them (single "Coming soon" entry with tooltip).
- `/api/market/summary` had no top-loser / buy-sell data — extended additively.
- No batch token endpoint existed for the Watchlist panel — added `/api/market/tokens`.
- The token-detail page's "holders/trades coming in P05" placeholders were left in place; the terminal panels now provide the real (RPC-limited, honestly labelled) versions.

## What was implemented

### Slice 1 — Workspace shell + navigation
- `src/app/(app)/app/terminal/page.tsx`: CSS Grid workspace (no react-grid-layout — bundle size not justified), responsive: 1 column mobile / 2 tablet / 3 desktop, panel sizes `sm|md|lg|xl` cycling.
- Presets: **Scalper / Researcher / Watchlist**; add/remove panels via the "Panel" dropdown; each panel has a width cycler and a remove button.
- Layout persisted via `storage.ts` versioned envelope (`gem_terminal_layout`, schema v1, zod-validated). Corrupt / absent / invalid (duplicate panel ids, unknown ids) → **Scalper fallback** (tested).
- `AppShell`: **Terminal is the first nav item**. The 3 Planned pages were removed from the active nav and grouped behind a single non-navigable "Coming soon" entry with a tooltip naming them (roadmap pages, routes intact).

### Slice 2 — Panels (`src/components/terminal/panels/`)
Every panel uses the shared `TerminalPanel` wrapper: title · source · "Updated Xs ago" · pause/refresh · expand-to-fullscreen, with loading skeleton / empty / error states.

1. **MarketPulsePanel** — tokens scanned, top gainer, top loser, top narrative, buy/sell pressure (AnimatedNumber). `/api/market/summary` extended with `topLoser*` and `buys24h/sells24h`.
2. **MoversPanel** — sortable (`@tanstack/react-virtual` virtualized) table: name + sparkline (synthesized from 24h/6h/1h/5m changes), price, 5m/1h/24h, ScoreRing, risk chip; new entries flash amber (`animate-flash-amber`); row click → Token Focus.
3. **WatchlistPanel** — live price/changes/liquidity for watched tokens via new batch endpoint `/api/market/tokens` (max 25/call); per-token client-side threshold rules (price/liquidity/volume above/below) evaluated on every poll; browser notification only with granted permission; footer: **"Alerts active while this tab is open"**.
4. **TokenFocusPanel** — CandleChart + LiquidityChart (P04, dynamic import) + BuySellBar; EmptyState "Select a token to focus" when none.
5. **HoldersPanel** — bar chart + slice-and-dice SVG treemap of the top 10 accounts; header states **"Top largest accounts (Solana RPC) — not a full holder list"**; hints labelled as *hints*. New route `/api/terminal/holders/[address]` (5-min cache, 30/min rate limit, BigInt basis-point math).
6. **WhaleFeedPanel** — recent large transactions via new `/api/terminal/whales?address=` (getSignaturesForAddress, 60 s signature cache, ≤6 getTransaction per call, price-weighted USD estimate); footer: **"RPC signatures only — partial history"**.
7. **LiquidityMonitorPanel** — LiquidityChart + liquidity change %; lock status: **"Unknown — no on-chain lock evidence available"**; LP add/remove honestly marked not derivable without an indexer.
8. **RiskEvidencePanel** — Observed / Calculated / Unknown evidence table; AI placeholder: **"AI analysis available with trial — coming in P06"**.
9. **ProviderHealthPanel** — provider status from `/api/health` (name, status dot, last success, error presence), with "ephemeral — resets on server restart" note.

### Slice 3 — Command bar (Ctrl/⌘K)
- `src/components/terminal/CommandBar.tsx`: Radix Dialog (scaleIn/fadeIn from P02), address or symbol search over the shared feed, recents (last 10, localStorage), explorer-safe navigation.
- Registered globally in `AppShell` (topbar) **and** in the terminal workspace header. Selection hands off via `/app/terminal?token=…` and is resolved by the page.
- Clicking a result always routes through the terminal page so the workspace selects the token.

### Slice 4 — Shared scheduler
- `src/lib/terminal/scheduler.ts` (pure class) + `src/hooks/useTerminalScheduler.ts` (React bridge) + `src/hooks/useTerminalPoll.ts` (React Query bridge).
- Panels subscribe with `{ key, fetchFn, intervalMs }`; ref-counted so two panels on one resource share one poll.
- **Pauses all polls when `document.hidden`** (visibilitychange + fire-time check).
- **429 backoff**: interval doubles, capped at 5 minutes; success resets to base (both tested).
- **Concurrency cap 3** (tested).
- Canonical React Query cache keys: `['market:feed']`, `['market:token', addr]`, `['market:summary']`, `['market:watchlist', key]`, `['terminal:holders', addr]`, `['terminal:whales', addr]`, `['terminal:liquidity', pair]`, `['terminal:health']` — panels showing the same token share one entry.

### Slice 5 — Tests (`src/lib/__tests__/terminal.test.ts`, 20 new)
- `schedulerPausesWhenHidden` (2 tests: hidden → no fetch; visible → fetch)
- `schedulerBackoffOn429` (interval doubles, no fetch at base interval, cap 5 min; success reset)
- concurrency cap ≤ 3
- `layoutStorageMigration` (corrupt JSON → Scalper; absent key; duplicate panels; unknown panel id; valid round-trip)
- `thresholdAlertEvaluator` (price > threshold → alert; below-threshold; liquidity below; mismatched address)
- `holderConcentrationMath` (BigInt basis points, GH-A07 1/1000 → 0.10% case, mixed aggregation, zero supply, 99.99% large-BigInt case, formatting)

## Honesty / limitations (unchanged principles)
- No background worker: panels refresh **only while the page is open**; no wording claims 24/7 monitoring.
- Holder data is the RPC's largest-accounts view only — never a full holder list.
- Whale feed is a partial signature window (~20 signatures, ≤6 parsed transactions).
- Liquidity lock status remains *unknown* (no on-chain lock evidence).
- Scores remain heuristic indicators, not investment advice; "Unknown" never means safe.

## Performance notes (8+ panels)
- All lists virtualized or bounded; polling centralized with pause-when-hidden and 429 backoff.
- Charts remain behind `next/dynamic ssr:false` so terminal First Load JS stays 21.3 kB (route output above).
- Frame-drop measurement on a mid-range laptop was not run in this offline environment; the mitigations (virtualization, CSS-class row flashes instead of per-row JS motion, visibility-based pausing, concurrency cap) are in place per the P02 motion guidance. Recommend a manual Lighthouse/DevTools run before deploy.

## Quality gate
- `npx tsc --noEmit` → 0 errors
- `npm run lint` → 0 errors (89 pre-existing warnings)
- `npx vitest run` → **806 passed** (786 baseline + 20 new)
- `npm run build` → PASS (`/app/terminal` 21.3 kB First Load JS)
- `git status` → clean

## Commits
- `1944fe6` feat(terminal): shared polling scheduler, layout/alert/holder libs
- `6def6f0` feat(terminal): panel components and data routes
- `9402a86` feat(terminal): workspace shell, layout storage, navigation
- `8484ade` test: terminal workspace tests

STOP after P05 — P06 not started.
