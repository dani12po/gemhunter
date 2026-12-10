# P02 — Design System & Motion Report

**Branch:** `upgrade/pro-redesign`
**Date:** 2026-12-10
**Status:** ✅ COMPLETE

---

## Pre-flight Note

Baseline before any changes: 724 tests passing (45 test files). TypeScript had 4 errors
in the motion components (committed but not yet type-safe). Build was passing.

Items already applied from an earlier session that were committed but had TypeScript errors:
- `src/lib/motion.ts` — existed but had unused `Variants` import patterns
- `src/components/motion/` folder — 5 of 6 required files present (missing `StaggerItem` was actually in `Stagger.tsx`)
- `src/app/(app)/app/template.tsx` and `src/app/(marketing)/template.tsx` — existed
- `src/styles/tokens.css` — P02 tokens already added
- `src/styles/globals.css` — keyframes and animation utilities already added
- `src/components/ui/Badge.tsx`, `Button.tsx`, `Card.tsx`, `RiskMeter.tsx`, `ScoreRing.tsx` — already updated

---

## Work Done

### TypeScript Errors Fixed (4 → 0)

The `motion/react` library redefines event handler types (`onAnimationStart`, `onDrag`, etc.)
in ways that conflict with `React.HTMLAttributes<HTMLDivElement>`. Spreading all HTML attributes
onto a `motion()` element caused TS2322 type errors.

**Fix:** Rewrote `HoverLift`, `Pressable`, and `Stagger`/`StaggerItem` to use explicit, narrow
props instead of extending `React.HTMLAttributes`. Each component now accepts only what it uses
(`children`, `className`, `style`, `onClick`). This is cleaner and avoids the conflict entirely.

Files changed:
- `src/components/motion/HoverLift.tsx`
- `src/components/motion/Pressable.tsx`
- `src/components/motion/Stagger.tsx`

### formatNumber Utility Extracted

The `defaultFormat` function was private inside `AnimatedNumber.tsx` (a `.tsx` file with JSX).
Vitest runs in `node` environment and cannot parse JSX, so the function was not testable.

**Fix:** Extracted to `src/lib/formatNumber.ts` (pure TypeScript, no JSX). `AnimatedNumber.tsx`
now imports from there. This makes the formatting logic fully testable.

### Motion Tests Added

Created `src/lib/__tests__/motion.test.ts` with 15 tests:
- `formatNumber`: 9 tests covering zero, NaN, Infinity, negative, K/M/B suffixes
- `motion lib exports`: 4 tests verifying all required variants and DURATION/EASING exports exist
- `useReducedMotionSafe contract`: 3 tests verifying the `window.matchMedia` API contract
  the hook depends on

### Design Page Updated

Added **Motion Primitives (P02)** section to `src/app/(dev)/_design/page.tsx` with live examples of:
- `AnimatedNumber` — zero, negative, 1.23M, 4.20B
- `HoverLift` — all 4 glow variants
- `Pressable` — div and button variants
- `Stagger` + `StaggerItem` — 6-item grid
- `Badge` pulse variant

---

## Verification Results

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | ✅ 0 errors |
| `npm run lint` | ✅ 0 errors (89 pre-existing warnings, none in new files) |
| `npx vitest run` | ✅ 739 passed (724 baseline + 15 new) |
| `npm run build` | ✅ PASS |
| `node scripts/check-no-raw-hex.mjs` | ✅ 0 findings (311 files scanned) |
| `git status` | ✅ No uncommitted tracked changes |

---

## Commits

| Hash | Message |
|------|---------|
| `d09b9bc` | feat(tokens): extend shadow, glow, gradient tokens (P02) |
| `eb424f2` | feat(motion): motion system lib, formatNumber util, and components (P02) |
| `49a5127` | feat(ui): animate ui components with motion primitives (P02) |
| `a13e2d5` | feat(routing): page transition templates for app and marketing routes (P02) |
| `9b4bea8` | test: motion system tests and design page motion primitives section (P02) |
| `c83bf7a` | chore: install motion package, remove stale prompt file (P02) |

---

## Component Inventory

### `src/lib/motion.ts`
Exports: `fadeUp`, `fadeIn`, `scaleIn`, `stagger`, `springSoft` (Variants), `DURATION`, `EASING`, `useReducedMotionSafe()`

### `src/lib/formatNumber.ts`
Exports: `formatNumber(v: number): string` — K/M/B abbreviation with 2 decimal places

### `src/components/motion/`
| File | Exports | Reduced-motion safe |
|------|---------|---------------------|
| `PageTransition.tsx` | `PageTransition` | ✅ renders children passthrough |
| `Stagger.tsx` | `Stagger`, `StaggerItem` | ✅ renders plain tags |
| `AnimatedNumber.tsx` | `AnimatedNumber` | ✅ skips count-up animation |
| `HoverLift.tsx` | `HoverLift` | ✅ renders plain div |
| `Pressable.tsx` | `Pressable` | ✅ renders plain element |
| `index.ts` | re-exports all | — |

### Template files
- `src/app/(app)/app/template.tsx` — wraps app routes with `PageTransition`
- `src/app/(marketing)/template.tsx` — wraps marketing routes with `PageTransition`

---

## Token Additions (tokens.css)

All additive — no existing token removed or renamed.

| Category | Tokens |
|----------|--------|
| Elevation | `--shadow-sm`, `--shadow-md`, `--shadow-lg` |
| Glow | `--glow-amber`, `--glow-green`, `--glow-red` |
| Gradients | `--surface-grad-1`, `--surface-grad-2`, `--surface-grad-3` |
| Border | `--border-highlight` (1px top-edge highlight) |

CSS utility classes added in `globals.css`:
`.surface-grad-1/2/3`, `.border-top-highlight`, `.animate-flash-green/red/amber`,
`.animate-fade-in/fade-up/scale-in/slide-up/slide-down`, `.animate-pulse-dot`

---

## Notes / Deferred

- Playwright smoke test for `reducedMotion: 'reduce'` deferred — no Playwright setup in this project yet
- Full per-route animation application (Scanner row enter/exit, Swap modal transitions, etc.)
  deferred — requires touching many feature components beyond the P02 primitives scope.
  The primitives are ready for use; `HoverLift` on Card, `PageTransition` on templates,
  and `Stagger` for lists cover the core pattern.
- Lighthouse performance baseline not measured — dev server baseline recording requires a
  browser session outside this workflow scope.
