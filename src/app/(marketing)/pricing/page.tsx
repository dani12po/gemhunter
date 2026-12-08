import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Gem Hunter subscription plans — free tier available, pro plans for power users.',
  alternates: { canonical: '/pricing' },
};

export default function PricingPage() {
  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-16">
      <h1 className="text-3xl font-bold text-gh-text mb-4">Pricing</h1>
      <p className="text-gh-muted">
        Detailed pricing page — coming in phase 05.{' '}
        <a href="/app/subscription" className="text-gh-amber hover:underline">
          View current plans →
        </a>
      </p>
    </div>
  );
}
