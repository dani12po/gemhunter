# PROMPT-04 PLAN — App Shell, Routing, SEO

## Files to create / modify (order matters)

1. **T1 Route groups**
   - Create `src/app/(marketing)/layout.tsx` — MarketingNav + Footer stubs
   - Create `src/app/(marketing)/page.tsx` — landing stub with "Launch App" button
   - Create `src/app/(marketing)/pricing/page.tsx` — stub
   - Create `src/app/(marketing)/security/page.tsx` — stub
   - Create `src/app/(marketing)/developers/page.tsx` — move developer page content
   - Create `src/app/(marketing)/legal/terms/page.tsx`, `privacy/page.tsx`, `risk/page.tsx` — stubs
   - Create `src/app/(app)/app/layout.tsx` — SolanaProvider + QueryClientProvider + Toaster + AppShell
   - git mv pages to new locations (keep git history)
   - Modify `src/app/layout.tsx` — remove SolanaProvider, add metadata, viewport

2. **T2 AppShell**
   - Create `src/lib/context/AppContext.tsx` — swapModalOpen, selectedToken state
   - Create `src/components/layout/AppShell.tsx` — sidebar, topbar, mobile bottom tab
   - Delete old Header.tsx and Sidebar.tsx after verifying no other imports

3. **T3 Redirects**
   - Modify `next.config.js` — add redirects() with 8 permanent redirects
   - Create `src/lib/__tests__/routing.test.ts` — test redirects function
   - Update all internal href links in src/

4. **T4 State pages**
   - Create `src/app/(app)/app/loading.tsx`
   - Create `src/app/(app)/app/error.tsx`
   - Create `src/app/(app)/app/not-found.tsx`
   - Create `src/app/not-found.tsx` (root)
   - Create `src/app/error.tsx` (root)
   - Create `src/app/global-error.tsx` (root)

5. **T5 Settings**
   - Create `src/lib/storage.ts` — typed localStorage with zod + versioning
   - Create `src/app/(app)/app/settings/page.tsx` — functional settings page

6. **T6 SEO**
   - Create `src/app/icon.svg`
   - Create `src/app/opengraph-image.tsx`
   - Create `src/app/manifest.ts`
   - Create `src/app/robots.ts`
   - Create `src/app/sitemap.ts`
   - Modify root layout metadata (remove "100x" claim)

## Risks
- git mv with Windows PowerShell needs careful quoting
- Some pages import Header/Sidebar — must update imports first
- SolanaProvider removal from root layout may break wallet-dependent pages until layout wrappers are in place
- @tanstack/react-query was not in package.json (now added)
