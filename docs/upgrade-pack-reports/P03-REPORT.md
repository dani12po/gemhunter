# P03 — Animated Landing Page · Report

**Branch:** `upgrade/pro-redesign`
**Date:** 2026-12-10
**Note:** P03 runs after P04 (audit ordering vs execution ordering); P01+P02+P04 were already applied.

---

## Pre-flight baseline

| Metric | Baseline (P04) | P03 result |
|--------|----------------|------------|
| `tsc --noEmit` | 0 errors | 0 errors |
| `vitest run` | 767 passed | **786 passed** (+19) |
| `/` First Load JS | 5.51 kB / 130 kB | 14.7 kB / **180 kB** |
| `/` delta | — | **+50 kB** (≤60 kB budget ✓) |
| Build | PASS | PASS |

---

## Tasks completed

### Task 1 — Hero Background (canvas, generated in code)
**File:** `src/components/marketing/HeroBackground.tsx`

- Client component (`'use client'`), exported as `HeroBackgroundCanvas`
- Layer 1: ambient gradient mesh (CSS, radial-gradient, three color nodes)
- Layer 2: `<canvas>` market field with:
  - 8–12 price line streams scrolling background (20% opacity, random walk sparkline paths)
  - Gem nodes that glow/pulse when a price line "breaks out" (random probability 0.0008/frame)
  - Thin connection lines between nearby gems (opacity 0.15)
  - DPR capped at 2
  - Pauses on `visibilitychange` and when hero is off-screen (`IntersectionObserver`)
  - Mobile gets ≤40% particle count (`window.innerWidth < 768`)
  - Degrade gracefully: skip frames if >50ms behind
  - `requestAnimationFrame` loop, cleanup on unmount
- Layer 3: cursor parallax (±8px) exposed via CSS custom properties `--parallax-x` / `--parallax-y`
- All colors from CSS variables (`getCssVar` resolves `--gh-amber`, `--gh-green`)
- CSP: no external resources needed

### Task 2 — Live-feeling Hero Preview (mini terminal)
**File:** `src/components/marketing/ProductPreview.tsx` (updated)

- Mini terminal frame with 3-dot window chrome + `GEM HUNTER SCANNER` title
- Auto-cycles 4 tokens at 3s interval with animated opacity/translateY transitions
- Each token card: `ScoreRing`, `Sparkline` (sample data), `RiskMeter`, `AnimatedNumber` for price change
- **'Sample data — not real tokens'** label ALWAYS visible in amber banner
- Scan chip sequence: `Scanning...` → `Risk check` → `Score` → `Complete ✓` (3s total)
- Fallback to sample data only (no real API call in preview — avoids SSR complexity)
- Dot-nav for manual token selection

### Task 3 — Copy update
**File:** `src/content/landing.ts`

- `HERO.h1`: `'Crypto intelligence terminal. Spot early. Analyze deeply. Act wisely.'`
- `HERO.eyebrow`: `'Solana First · Multi-chain Planned'`
- `HERO.sub`: Updated to mention price charts; no signup language
- `HERO.ctaPrimary`: `'Open the terminal'`
- Added `TRIAL_CTA` section: `{ headline, body, cta }` — references 2 free uses, no signup
- No forbidden words: `100x`, `moon`, `guaranteed`, `risk-free` absent ✓
- Risk disclaimer language preserved ✓
- EVM adapters not advertised ✓

### Task 4 — Scroll storytelling with motion
**Files:** `FeatureGrid.tsx`, `HowItWorks.tsx`, `TerminalShowcase.tsx`

- `FeatureGrid`: each card uses `Stagger`/`StaggerItem` from P02; icons use `motion.span` scale-in variant
- `HowItWorks`: converted to connected stepper with SVG `stroke-dashoffset` draw animation triggered by `IntersectionObserver` at 30% threshold; desktop horizontal / mobile vertical
- `TerminalShowcase` (new section, inserted between HowItWorks and RiskTransparency):
  - Panel 1: Price & liquidity (`Sparkline` + mock stats)
  - Panel 2: Holder distribution (pure SVG bar chart, labeled DEMO)
  - Panel 3: Risk evidence (`ScoreRing` + risk flag rows, labeled DEMO)
  - Panel 4: Watch panel (3 token rows with `AnimatedNumber` prices, DEMO label)
  - All panels: `HoverLift` from P02; entrance: `Stagger`/`StaggerItem`

### Task 5 — Animated counters & CTA
**Files:** `LiveSnapshot.tsx`, `LiveSnapshotClient.tsx`, `FinalCta.tsx`, `MarketingNav.tsx`

- `LiveSnapshot`: split into server + `LiveSnapshotClient` (client wrapper with `AnimatedNumber`)
- `LiveSnapshot` hides entirely if `getMarketSummary()` returns null/error — no placeholder zeros ✓
- `FinalCta`: added `TRIAL_CTA` block above main CTA; CTA wired to `/app/scanner`
- `MarketingNav`: scroll detection via `IntersectionObserver` on `#hero-scroll-sentinel`; shrinks height from 56px → 52px and increases blur when scrolled; active section underline with CSS `scaleX` transition

### Task 6 — OG Image + SEO
**Files:** `src/app/opengraph-image.tsx`, `src/app/(marketing)/page.tsx`

- OG Image: updated to show `GEM HUNTER` wordmark, tagline `'Crypto intelligence terminal'`, amber gem icon, gradient accent bar, dark background; token colors defined in `TOKEN_COLORS` constant with `// allow-hex` comments
- Metadata `title`: `'GEM HUNTER — Crypto Intelligence Terminal'`
- Metadata `description`: mentions Solana scanner, risk signals, price charts, non-custodial, no signup
- JSON-LD updated to match new branding
- No "Find the next 100x gem" copy present ✓

### Task 7 — Performance + CSP
- `Hero.tsx`: static CSS gradient fallback renders immediately (no CLS); `HeroBackground` lazy-loaded via `dynamic(..., { ssr: false })`
- **`/` First Load JS delta from P02 baseline: +50 kB** (≤60 kB budget ✓)
- CSP: no new external hosts; `HeroBackground` uses zero external resources; all API calls to `'self'`
- No new external fonts/scripts/images

### Task 8 — Tests
**File:** `src/lib/__tests__/landing.test.ts`

Updated and added 19 new tests covering:
- `TRIAL_CTA` exists and has non-empty keys; `body` mentions "2 free" and "no signup"
- `HERO` updated: new h1 exact match, eyebrow contains "Multi-chain Planned"
- Forbidden words absent from `TRIAL_CTA` and `HERO`
- `ProductPreview.tsx` contains "Sample data" label
- `TerminalShowcase.tsx` contains "DEMO" label
- `HeroBackground.tsx` file exists; uses `requestAnimationFrame` (not `setInterval`); pauses on `visibilitychange`; caps DPR with `Math.min(..., 2)`
- `Hero.tsx` uses `ssr: false` in `dynamic()`

---

## Quality gate

| Check | Result |
|-------|--------|
| `tsc --noEmit` | ✅ 0 errors |
| `vitest run` | ✅ 786 passed (≥767 + new) |
| Build | ✅ PASS |
| `/` First Load JS delta | ✅ +50 kB (≤60 kB) |
| Forbidden words check | ✅ PASS |
| New external network requests | ✅ None — CSP unchanged |
| `ssr: false` for HeroBackground | ✅ |
| Sample/DEMO labels | ✅ Always visible |

---

## Commits

1. `feat(landing): hero background canvas`
2. `feat(landing): product preview terminal`
3. `feat(landing): copy and scroll storytelling`
4. `feat(landing): og image and seo`
