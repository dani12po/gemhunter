import type { Metadata } from 'next';
import { Hero } from '@/components/marketing/Hero';
import { IntegrationStrip } from '@/components/marketing/IntegrationStrip';
import { LiveSnapshot } from '@/components/marketing/LiveSnapshot';
import { FeatureGrid } from '@/components/marketing/FeatureGrid';
import { HowItWorks } from '@/components/marketing/HowItWorks';
import { RiskTransparency } from '@/components/marketing/RiskTransparency';
import { SecuritySection } from '@/components/marketing/SecuritySection';
import { PricingTeaser } from '@/components/marketing/PricingTeaser';
import { Faq } from '@/components/marketing/Faq';
import { FinalCta } from '@/components/marketing/FinalCta';

export const metadata: Metadata = {
  title: 'Gem Hunter — Solana Token Scanner',
  description:
    'Real-time Solana token scanner with on-chain risk signals and non-custodial swaps. No account required.',
  alternates: {
    canonical: 'https://gemhunter.app/',
  },
  openGraph: {
    title: 'Gem Hunter — Solana Token Scanner',
    description:
      'Real-time scanner, on-chain risk signals, and one-click swaps — non-custodial, no sign-up.',
    type: 'website',
    url: 'https://gemhunter.app/',
    siteName: 'Gem Hunter',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Gem Hunter — Solana Token Scanner',
    description:
      'Real-time scanner, on-chain risk signals, and one-click swaps — non-custodial, no sign-up.',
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
  name: 'Gem Hunter',
  applicationCategory: 'FinanceApplication',
  operatingSystem: 'Web',
  description:
    'Non-custodial Solana token discovery tool with on-chain risk signals, Jupiter swaps, and Raydium liquidity tools.',
  url: 'https://gemhunter.app/',
  softwareVersion: '0.5.0',
  keywords: 'Solana, token scanner, DeFi, risk analysis, Jupiter, Raydium',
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

        {/* 2. Integration strip */}
        <IntegrationStrip />

        {/* 3. Live snapshot — renders only when data available */}
        <LiveSnapshot />

        {/* 4. Features */}
        <FeatureGrid />

        {/* 5. How it works */}
        <HowItWorks />

        {/* 6. Risk transparency */}
        <RiskTransparency />

        {/* 7. Security */}
        <SecuritySection />

        {/* 8. Pricing teaser */}
        <PricingTeaser />

        {/* 9. FAQ */}
        <Faq />

        {/* 10. Final CTA */}
        <FinalCta />
      </main>
    </>
  );
}
