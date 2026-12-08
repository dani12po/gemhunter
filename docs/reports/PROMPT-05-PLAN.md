# PROMPT-05 PLAN — Landing Page

## Scope
Build the full marketing landing page for Gem Hunter following LANDING_SPEC.md.

## Files to create/modify (order)

1. `src/content/landing.ts` — centralized content
2. `src/content/sample-tokens.ts` — 5 fictional sample tokens
3. `src/lib/market/summary.ts` — stub returning null
4. `src/components/brand/Logo.tsx` — wordmark + SVG gem
5. `src/components/marketing/MarketingNav.tsx`
6. `src/components/marketing/Hero.tsx`
7. `src/components/marketing/ProductPreview.tsx`
8. `src/components/marketing/IntegrationStrip.tsx`
9. `src/components/marketing/LiveSnapshot.tsx`
10. `src/components/marketing/FeatureGrid.tsx`
11. `src/components/marketing/HowItWorks.tsx`
12. `src/components/marketing/RiskTransparency.tsx`
13. `src/components/marketing/SecuritySection.tsx`
14. `src/components/marketing/PricingTeaser.tsx`
15. `src/components/marketing/Faq.tsx`
16. `src/components/marketing/FinalCta.tsx`
17. `src/components/marketing/Footer.tsx`
18. `src/components/marketing/Reveal.tsx`
19. `src/app/(marketing)/page.tsx` — main landing page (replace stub)
20. `src/app/(marketing)/layout.tsx` — update to use real MarketingNav/Footer
21. `src/app/(marketing)/pricing/page.tsx` — full pricing page
22. `src/app/(marketing)/security/page.tsx` — full security page
23. `src/app/(marketing)/legal/terms/page.tsx` — ToS draft
24. `src/app/(marketing)/legal/privacy/page.tsx` — Privacy draft
25. `src/app/(marketing)/legal/risk/page.tsx` — Risk Disclosure
26. `src/app/(marketing)/developers/page.tsx` — cleaned developer page (no @solana/*)
27. `src/lib/__tests__/landing.test.ts` — tests
28. `src/app/(marketing)/sitemap.ts` — sitemap
29. `src/app/opengraph-image.tsx` — OG image

## Risks
- Developer page currently uses @solana/* — must replace with static content
- Faq requires Radix Accordion — @radix-ui/react-accordion may need to be added
- LiveSnapshot must return null to avoid dummy data

## Commits
1. `feat(landing): content and sample data`
2. `feat(landing): marketing components`
3. `feat(landing): pages`
4. `test: landing content validation`
