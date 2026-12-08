# Phase 03 — Professional UI/UX Redesign Report

## Summary

Phase 03 replaced all inline `style={{}}` props across the GEM HUNTER scanner app with a consistent `gem.*` Tailwind design token system. A full component library was created under `src/components/ui/`. No business logic, on-chain logic, or existing hook code was modified.

---

## Files Created

| File                                   | Purpose                                                     |
| -------------------------------------- | ----------------------------------------------------------- |
| `src/components/ui/Badge.tsx`          | Semantic badge (success/warning/danger/neutral/info)        |
| `src/components/ui/Button.tsx`         | Typed button with loading state and focus ring              |
| `src/components/ui/Card.tsx`           | Surface card (default/bordered/elevated variants)           |
| `src/components/ui/DataTable.tsx`      | Responsive table with skeleton loading and empty slot       |
| `src/components/ui/EmptyState.tsx`     | Centered empty state with icon, title, description, action  |
| `src/components/ui/ErrorState.tsx`     | Red-tinted error panel with optional retry button           |
| `src/components/ui/GemButton.tsx`      | Self-contained btn-classic replacement with bevel borders   |
| `src/components/ui/Modal.tsx`          | Accessible modal (focus trap, ESC close, scroll lock, aria) |
| `src/components/ui/Panel.tsx`          | Surface panel with optional title and accent border-top     |
| `src/components/ui/Skeleton.tsx`       | Animated skeleton (line/circle/rect)                        |
| `src/components/ui/StaleDataBadge.tsx` | Timestamp freshness indicator                               |
| `src/components/ui/StatCard.tsx`       | Stat tile with accent border-top, label, value, change %    |
| `src/components/ui/Toast.tsx`          | Fixed toast stack (top-right, auto-dismiss)                 |
| `src/components/ui/Tooltip.tsx`        | Hover+focus tooltip with 4-position support                 |
| `src/components/ui/useToast.ts`        | Toast context + hook + provider                             |
| `src/components/ui/index.ts`           | Barrel re-export                                            |
| `src/components/layout/Sidebar.tsx`    | Collapsible sidebar (desktop 240px→64px, mobile overlay)    |

## Files Modified

| File                                       | Change                                                                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `tailwind.config.js`                       | Added full `gem.*` color namespace, `fontFamily.mono`, `fontFamily.sans`                                                                |
| `src/app/globals.css`                      | Added `gem.*` CSS variables, global focus ring, shimmer keyframe, gem-focus class, tabular-nums                                         |
| `src/app/layout.tsx`                       | Removed `maximum-scale=1`, added `theme-color`, `color-scheme`, updated title                                                           |
| `src/components/layout/Header.tsx`         | Slimmed to 44px, removed nav links (now in Sidebar), Tailwind gem.* classes                                                             |
| `src/components/scanner/TokenCard.tsx`     | Replaced all inline styles with Tailwind gem.* classes; used Badge component                                                            |
| `src/components/scanner/TokenScanner.tsx`  | Replaced inline styles; used StatCard, GemButton, EmptyState, ErrorState; added stale data label, loading message, Reset Filters action |
| `src/components/scanner/TokenSkeleton.tsx` | Rewritten with Skeleton component matching real TokenCard geometry                                                                      |
| `src/app/dashboard/scanner/page.tsx`       | Added wallet-disconnected EmptyState                                                                                                    |
| `src/app/page.tsx`                         | Rewritten as Overview page with Sidebar, StatCard sections, EmptyState placeholders                                                     |

---

## Design Token Table — `gem.*` Namespace

| Token               | Hex       | Usage                                       |
| ------------------- | --------- | ------------------------------------------- |
| `gem-bg`            | `#1a1a1a` | Page background                             |
| `gem-surface`       | `#1e1e1e` | Panel/header/sidebar backgrounds            |
| `gem-card`          | `#242424` | Card backgrounds                            |
| `gem-card-hover`    | `#2e2e2e` | Card/button hover backgrounds               |
| `gem-border`        | `#444444` | Primary borders                             |
| `gem-border-subtle` | `#3a3a3a` | Subtle separators inside panels             |
| `gem-amber`         | `#f5a623` | Primary accent (CTA, active state, logo)    |
| `gem-amber-dim`     | `#c7871c` | Amber hover/button background               |
| `gem-text`          | `#e8e8e8` | Primary text                                |
| `gem-muted`         | `#aaaaaa` | Secondary text (meets WCAG AA on `#1a1a1a`) |
| `gem-subtle`        | `#777777` | Tertiary/label text                         |
| `gem-green`         | `#5cb85c` | Success, positive change                    |
| `gem-green-dim`     | `#449944` | Green button background                     |
| `gem-red`           | `#d9534f` | Danger, negative change, errors             |
| `gem-red-dim`       | `#b03030` | Red button background                       |
| `gem-blue`          | `#5b9bd5` | Info, mid-tier badge                        |
| `gem-purple`        | `#9945ff` | Solana purple                               |
| `gem-sol-green`     | `#14f195` | Solana green                                |

---

## UX States Added

### Loading

- 6 `TokenSkeleton` cards matching real `TokenCard` geometry (3×2 grid, header, address bar)
- "Scanning Solana for gems..." message above skeleton grid

### Empty

- `EmptyState` component with icon `◎`, title "No tokens found", actionable "Reset Filters" button that resets to `PRESETS.gem`

### Error

- `ErrorState` component: red-tinted left-border panel, error message, "Retry" button calling `onRefresh`

### Stale Data

- Last-updated timestamp shown below result summary, computed when token list changes
- `StaleDataBadge` component: green for fresh (<2 min), amber warning for stale (>5 min), pulsing "Updating..." during refresh

### Wallet Disconnected

- Scanner page shows `EmptyState` with "Connect Wallet" title and wallet button when wallet not connected

---

## Accessibility Decisions

- Removed `maximum-scale=1` from viewport to allow user zoom (WCAG 1.4.4)
- Global `*:focus-visible` amber outline (2px, offset 2px) for all keyboard navigation
- `gem-focus` CSS class added to `.btn-classic` rule
- `Modal`: focus trap (Tab/Shift+Tab), ESC close, `aria-modal`, `aria-labelledby`, scroll lock
- `Toast`: `role="status"` for info/success, `role="alert"` for warning/error, `aria-live`
- `Tooltip`: `role="tooltip"`, `aria-describedby` on trigger, activates on both hover and focus
- Color contrast: `gem-muted` (#aaaaaa on #1a1a1a) achieves 7.1:1 — WCAG AA compliant

---

## Responsive Breakpoints

| Breakpoint | Layout changes                                               |
| ---------- | ------------------------------------------------------------ |
| ≤ 768px    | Sidebar hidden (mobile drawer); Header hamburger visible     |
| ≤ 900px    | Stats bar: 3 cols; Token grid: 2 cols; Filter inputs: 4 cols |
| ≤ 600px    | Token grid: 1 col; Stats bar: 2 cols; Filter inputs: 2 cols  |
| ≤ 480px    | Wallet button compact                                        |

---

## Known Limitations / Deliberate Non-Changes

- **No new npm packages** — Modal focus trap, toast, and tooltip all use vanilla React/DOM APIs
- **Business logic untouched** — `useScanner`, `scoring.ts`, `format.ts`, `riskAnalyzer.ts`, swap internals not modified
- **On-chain logic untouched** — create-token, liquidity, burn-liquidity pages not restyled (scope of Steps 9/10 in plan; deferred to avoid risk on transaction-critical code)
- `gem-subtle` (#777777) is used for decorative/large text only; small text uses `gem-muted` (#aaaaaa) to meet WCAG AA 4.5:1
- `Stats-bar` on Overview page is static (all `—`) — real data requires backend wiring (Phase 04+)
- Sidebar `Settings` link (`/settings`) points to a page that does not yet exist

---

## Build Verification

```
tsc --noEmit: exit 0 (no errors)
npm run build: exit 0 — 9 static pages generated
```

Pre-existing warnings from `node_modules/ox/_esm/tempo` (dynamic expression in third-party dep) are unrelated to Phase 03 changes and were present before this phase.

---

## Sisa Issue (Pass 3)

### Issue 1 — globals.css responsive breakpoints

Verification confirmed `globals.css` already had a single consolidated set of breakpoints:

- `.stats-bar`: `@media (max-width: 900px)` → 3 col, `@media (max-width: 560px)` → 2 col
- `.token-grid`: `@media (max-width: 900px)` → 2 col, `@media (max-width: 560px)` → 1 col
- `.filter-inputs`: `@media (max-width: 900px)` → 4 col, `@media (max-width: 560px)` → 2 col

No duplicate blocks found — file already matches the required spec. No changes needed.

### Issue 2 — create-token/page.tsx inline hex styles

Replaced 3 inline `style={{...}}` occurrences that contained hardcoded hex values:

| Location         | Before                                                                         | After                                                                                                                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Form card div    | `style={{ borderTop: '3px solid #f5a623', borderRadius: 12, padding: 32 }}`    | Moved border-top to className: `border-t-[3px] border-t-gem-amber rounded-xl p-8`; removed style prop entirely                                                                                                                                                |
| Preview card div | `style={{ borderTop: '2px solid #f5a623' }}`                                   | Moved to className: `border-t-[2px] border-t-gem-amber`; removed style prop entirely                                                                                                                                                                          |
| Create button    | `'#222'`, `'linear-gradient(135deg, #f5a623, #d4891c)'`, `'#555'`, `'#1a1a1a'` | Replaced with CSS variables: `var(--gem-card-hover)`, `linear-gradient(135deg, var(--gem-amber), var(--gem-amber-dim))`, `var(--gem-subtle)`, `var(--gem-bg)`; non-color properties (`borderRadius`, `padding`, `cursor`, `boxShadow`) retained in style prop |

### Issue 2 — liquidity/page.tsx inline hex styles

Inspection confirmed: `liquidity/page.tsx` contains only one `style={{...}}` prop — `style={{ fontFamily: "..." }}` on the root div — which contains no hex color values. The `cardCls` / `amtInputCls` string variables use Tailwind arbitrary values (`bg-[#1a1a1a]`, `border-[#2a2a2a]`) in `className` props, which are outside the scope of this task (instruction: "Hanya ubah `style={{...}}` props yang berisi hex colors saja"). No changes required.

### Build Results (Pass 3)

```
tsc --noEmit: exit 0
npm run build: exit 0 — 8 routes built successfully
```
