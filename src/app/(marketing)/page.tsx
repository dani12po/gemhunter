import type { Metadata } from 'next';
import { Hero } from '@/components/marketing/Hero';
import { IntegrationStrip } from '@/components/marketing/IntegrationStrip';
import { LiveSnapshot } from '@/components/marketing/LiveSnapshot';
import { FeatureGrid } from '@/components/marketing/FeatureGrid';
import { HowItWorks } from '@/components/marketing/HowItWorks';
import { TerminalShowcase } from '@/components/marketing/TerminalShowcase';
import { RiskTransparency } from '@/components/marketing/RiskTransparency';
import { SecuritySection } from '@/components/marketing/SecuritySection';
import { PricingTeaser } from '@/components/marketing/PricingTeaser';
import { Faq } from '@/components/marketing/Faq';
import { FinalCta } from '@/components/marketing/FinalCta';

export const metadata: Metadata = {
  title: 'GEM HUNTER — Crypto Intelligence Terminal',
  description:
    'Real-time Solana token scanner with on-chain risk signals, price charts and non-custodial swaps. Free to use, no signup.',
  alternates: {
    canonical: 'https://gemhunter.app/',
  },
  openGraph: {
    title: 'GEM HUNTER — Crypto Intelligence Terminal',
    description:
      'Real-time Solana token scanner with on-chain risk signals, price charts and non-custodial swaps. Free to use, no signup.',
    type: 'website',
    url: 'https://gemhunter.app/',
    siteName: 'GEM HUNTER',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GEM HUNTER — Crypto Intelligence Terminal',
    description:
      'Real-time Solana token scanner with on-chain risk signals, price charts and non-custodial swaps. Free to use, no signup.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

// JSON-LD structured data — SoftwareApplication (no aggregateRating or offers)
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'GEM HUNTER',
  applicationCategory: 'FinanceApplication',
  operatingSystem: 'Web',
  description:
    'Non-custodial Solana token discovery tool with on-chain risk signals, Jupiter swaps, Raydium liquidity tools, and price charts.',
  url: 'https://gemhunter.app/',
  softwareVersion: '0.5.0',
  keywords: 'Solana, token scanner, DeFi, risk analysis, Jupiter, Raydium, crypto intelligence',
};

export default function LandingPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main id="main-content">
        {/* 1. Hero */}
        <Hero />

        {/* Sentinel for MarketingNav scroll detection (1px after hero) */}
        <div id="hero-scroll-sentinel" aria-hidden="true" />

        {/* 2. Integration strip */}
        <IntegrationStrip />

        {/* 3. Live snapshot — renders only when data available */}
        <LiveSnapshot />

        {/* 4. Features */}
        <FeatureGrid />

        {/* 5. How it works */}
        <HowItWorks />

        {/* 6. What the terminal shows (new P03 section) */}
        <TerminalShowcase />

        {/* 7. Risk transparency */}
        <RiskTransparency />

        {/* 8. Security */}
        <SecuritySection />

        {/* 9. Pricing teaser */}
        <PricingTeaser />

        {/* 10. FAQ */}
        <Faq />

        {/* 11. Final CTA */}
        <FinalCta />
      </main>
    </>
  );
}
