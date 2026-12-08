import type { Metadata } from 'next';
import { PlanComparison } from '@/components/subscription/PlanComparison';
import { SUBSCRIPTION_CONTENT as C } from '@/content/subscription';

export const metadata: Metadata = {
  title: 'Pricing — Gem Hunter',
  description:
    'Gem Hunter plan comparison. Free tier available now. Paid plans launch with the on-chain subscription program.',
  alternates: { canonical: 'https://gemhunter.app/pricing' },
  openGraph: {
    title: 'Pricing — Gem Hunter',
    description: 'Free tier available. Paid plans launch with on-chain billing.',
    url: 'https://gemhunter.app/pricing',
  },
  robots: { index: true, follow: true },
};

const BILLING_FAQ = [
  {
    q: 'When will paid plans launch?',
    a: 'The on-chain subscription program is not yet deployed. All paid plan features are shown for preview. Pricing and availability will be announced when the program is ready.',
  },
  {
    q: 'How does billing work?',
    a: 'Paid plans will be purchased on-chain via USDC on Solana. No credit card required. The exact mechanism is in development.',
  },
  {
    q: 'What happens when my plan expires?',
    a: 'Your account reverts to the Free tier. The Starter plan is a one-time 7-day pass and does not renew automatically.',
  },
  {
    q: 'Can I get a refund?',
    a: 'On-chain purchases are final by nature. We will publish a refund policy when billing launches. Check back before purchasing.',
  },
];

export default function PricingPage() {
  return (
    <main id="main-content" className="mx-auto max-w-[1200px] px-4 py-16 md:px-6">
      <div className="mb-12 text-center">
        <h1 className="mb-4 text-3xl font-bold text-gh-text md:text-4xl">Plans</h1>
        <p className="mx-auto max-w-xl text-base text-gh-muted">
          Free tier available now. Paid plans will launch with the on-chain subscription program.
        </p>
      </div>

      {/* Shared plan cards + comparison table (marketing variant) */}
      <PlanComparison variant="marketing" />

      {/* Billing FAQ */}
      <section aria-labelledby="billing-faq-heading" className="mt-16">
        <h2 id="billing-faq-heading" className="mb-6 text-xl font-bold text-gh-text">
          Billing questions
        </h2>
        <div className="max-w-2xl space-y-4">
          {BILLING_FAQ.map((item) => (
            <div
              key={item.q}
              className="rounded-lg border border-gh-border-subtle bg-gh-card p-5"
            >
              <h3 className="mb-2 text-sm font-semibold text-gh-text">{item.q}</h3>
              <p className="text-sm leading-relaxed text-gh-muted">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
