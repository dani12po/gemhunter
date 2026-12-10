# GEM HUNTER — Manual Smoke Test Script

Run these steps in order after `npm run dev` or `npm run build && npm start`.
No wallet connection required for steps 1–4 and 10–12.

**Environment:** http://localhost:3000  
**Network:** devnet (default — no real funds at risk)  
**Updated:** Upgrade Pack P08

---

## Steps

### 1. Landing page loads, hero canvas visible

1. Open http://localhost:3000
2. Confirm the page loads without a white screen or console error
3. Confirm the hero section is visible with an animated background (canvas) **or** a static gradient fallback if `prefers-reduced-motion` is active
4. Confirm the page title contains "GEM HUNTER"
5. Confirm the page does not contain the words: `100x`, `guaranteed`, `risk-free`

**Expected:** Page loads, background present, no forbidden claims.

---

### 2. "Open the terminal" CTA navigates to /app

1. On the landing page, locate a CTA button labeled "Open the terminal", "Launch app", or similar
2. Click it
3. Confirm the URL changes to `/app` or `/app/terminal` or `/app/scanner`
4. Confirm the app shell (sidebar + topbar) is visible

**Expected:** Navigation succeeds, app shell renders.

---

### 3. Terminal loads with default Scalper preset

1. Navigate to http://localhost:3000/app/terminal
2. Confirm the terminal workspace renders at least one panel
3. Confirm the default layout label reads "Scalper" or a named preset is active
4. Confirm no JavaScript errors appear in the browser console

**Expected:** Terminal renders with a default preset; no crashes.

---

### 4. CommandBar opens with Ctrl+K

1. On any `/app/*` page, press `Ctrl+K` (or `Cmd+K` on Mac)
2. Confirm a command bar / search palette appears
3. Type a letter and confirm results appear
4. Press `Escape` to close

**Expected:** Command bar opens, accepts keyboard input, closes on Escape.

---

### 5. Paste a Solana token address → TokenFocusPanel shows

1. In the terminal, open the CommandBar (`Ctrl+K`)
2. Paste the USDC address: `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`
3. Select the "Focus token" or "Open token" action if presented
4. Confirm a token focus panel (or token detail) appears with the USDC symbol

**Expected:** Token panel opens showing USDC data (or a loading state).

---

### 6. "Try free" chip on HoldersPanel → click → content reveals

1. Navigate to http://localhost:3000/app/terminal
2. Locate a panel that shows a "Try free" or "Trial" button (e.g. HoldersPanel)
3. Click the button once
4. Confirm the blurred/locked overlay disappears and content is revealed
5. Confirm a trial usage counter or "1 of 2 uses" message appears

**Expected:** First trial use granted; content revealed.

---

### 7. Click a second time → shows second use

1. Navigate to a second premium panel or the same panel
2. Click "Try free" again
3. Confirm content is revealed again
4. Confirm the counter shows "2 of 2 uses" or similar

**Expected:** Second trial use granted; counter updates.

---

### 8. Click third time → locked state shown, 'Payments not live' message visible

1. Click "Try free" on a premium feature a third time (after 2 uses are exhausted)
2. Confirm the locked / upgrade prompt appears
3. Confirm the UI does NOT redirect to a payment page
4. Confirm the UI shows a message like "Payments not live" or "Upgrade to Pro (payments coming soon)"
5. Confirm no charge dialog, no Stripe, no wallet transaction request

**Expected:** Locked state shown; payment clearly unavailable; no charge initiated.

---

### 9. /app/subscription shows current plan (Free), 'Payments not live' on paid plans

1. Navigate to http://localhost:3000/app/subscription
2. Confirm the page loads without wallet connection (or prompts to connect but still shows plan info)
3. Confirm current plan is shown as "Free"
4. Inspect the paid plan buttons (Intro / Pro / Premium)
5. Confirm each paid plan shows "Payments not live" or "Coming soon" — no active purchase button

**Expected:** Subscription page renders; Free plan shown; no active payment flow.

---

### 10. /app/scanner → token list loads, no wallet required

1. Navigate to http://localhost:3000/app/scanner in a fresh incognito window (no wallet)
2. Confirm the token list loads (or shows a loading skeleton, then data)
3. Confirm there is NO "Connect Wallet to view" gate blocking the list
4. Confirm at least one token row is visible

**Expected:** Scanner accessible without wallet; token list loads.

---

### 11. Click a token → /app/token/[address] opens with tabs

1. In the scanner, click any token row
2. Confirm navigation to `/app/token/<address>`
3. Confirm the token header shows the symbol and price
4. Confirm at least 3 tabs are visible (e.g. Overview, Chart, Risk)

**Expected:** Token detail page loads with tab navigation.

---

### 12. Risk tab → disclaimer visible, no 'Safe' labels

1. On a token detail page, click the **Risk** tab
2. Confirm a risk disclaimer is visible at the top of the tab content
3. Confirm the page does NOT show any label reading "Safe" or "Guaranteed safe"
4. Confirm risk indicators use "Observed / Calculated / Unknown" terminology

**Expected:** Risk tab shows honest, evidence-based content with disclaimer.

---

## Post-Smoke Notes

- If any step fails, check the browser console for errors and cross-reference `docs/KNOWN_LIMITATIONS.md`
- Steps 6–8 (trial) depend on `SUBSCRIPTION_VERIFIER_SECRET` and `VISITOR_COOKIE_SECRET` being set in `.env.local`
- Steps 10–12 require `NEXT_PUBLIC_RPC_URL` or the public devnet RPC to be reachable
- The smoke test does not verify Lighthouse performance or axe accessibility — run those separately (see `docs/upgrade-pack-reports/P08-GATES.txt`)
