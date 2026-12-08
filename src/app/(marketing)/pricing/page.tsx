import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, AlertCircle } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Pricing — Gem Hunter',
  description:
    'Gem Hunter plan comparison. Free tier available now. Paid plans coming when the on-chain subscription program launches.',
  alternates: { canonical: 'https://gemhunter.app/pricing' },
  openGraph: {
    title: 'Pricing — Gem Hunter',
    description: 'Free tier available. Paid plans coming soon.',
    url: 'https://gemhunter.app/pricing',
  },
  robots: { index: true, follow: true },
};

const PLANS = [
  {
    id: 'free',
    name: 'Free',
    status: 'active' as const,
    periodLabel: 'Forever',
    aiPerDay: 3,
    mcpPerDay: 10,
    watchlistAssets: 10,
    walletWatchlists: 2,
    historyDays: 1,
    features: [
      'Basic multi-chain discovery',
      'Basic risk indicators',
      '3 AI requests/day',
      '10 watchlist assets',
      '2 wallet watchlists',
      '24-hour token history',
      'Read-only MCP (10 calls/day)',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    status: 'coming_soon' as const,
    periodLabel: '7-day pass',
    aiPerDay: 20,
    mcpPerDay: 100,
    watchlistAssets: 50,
    walletWatchlists: 10,
    historyDays: 7,
    note: 'Non-renewing. Must repurchase after expiry.',
    features: [
      'Standard scan refresh',
      '7-day token history',
      '20 AI requests/day',
      '50 watchlist assets',
      '10 wallet watchlists',
      'Read-only MCP (100 calls/day)',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    status: 'coming_soon' as const,
    periodLabel: '30-day',
    isPopular: true,
    aiPerDay: 100,
    mcpPerDay: 1000,
    watchlistAssets: 250,
    walletWatchlists: 50,
    historyDays: 30,
    features: [
      'Fast scan refresh',
      '30-day token history',
      '100 AI requests/day',
      '250 watchlist assets',
      '50 wallet watchlists',
      'Read + prepare MCP (1,000 calls/day)',
      'Transaction preparation (no signing)',
    ],
  },
  {
    id: 'elite',
    name: 'Elite',
    status: 'coming_soon' as const,
    periodLabel: '30-day',
    aiPerDay: 400,
    mcpPerDay: 5000,
    watchlistAssets: 1000,
    walletWatchlists: 200,
    historyDays: 90,
    features: [
      'Priority queue',
      '90-day token history',
      '400 AI requests/day',
      '1,000 watchlist assets',
      '200 wallet watchlists',
      'Full MCP automation (5,000 calls/day)',
      'Transaction preparation (no signing)',
      'Advanced batch security reports',
    ],
  },
];

const BILLING_FAQ = [
  {
    q: 'When will paid plans launch?',
    a: 'The on-chain subscription program is not yet deployed. All paid plan features are shown for preview. Pricing and availability will be announced when the program is ready.',
  },
  {
    q: 'How does billing work?',
    a: 'Paid plans will be purchased on-chain via Solana. No credit card required. The exact mechanism is in development.',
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
    <main id="main-content" className="max-w-[1200px] mx-auto px-4 md:px-6 py-16">
      <div className="text-center mb-12">
        <h1 className="text-3xl md:text-4xl font-bold text-gh-text mb-4">Plans</h1>
        <p className="text-gh-muted text-base max-w-xl mx-auto">
          Free tier available now. Paid plans will launch with the on-chain subscription program.
        </p>
      </div>

      {/* Coming soon banner */}
      <div
        className="rounded-lg border p-4 mb-10 flex items-start gap-3 max-w-2xl mx-auto"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--gh-amber) 8%, transparent)',
          borderColor: 'color-mix(in srgb, var(--gh-amber) 25%, transparent)',
        }}
      >
        <AlertCircle
          size={18}
          strokeWidth={1.75}
          className="shrink-0 mt-0.5"
          style={{ color: 'var(--gh-amber)' }}
        />
        <div>
          <p className="text-sm font-medium text-gh-text mb-1">
            Subscription program is not live
          </p>
          <p className="text-sm text-gh-muted">
            The on-chain billing program has not been deployed. Paid plans are for preview only. No
            payments are accepted yet.
          </p>
        </div>
      </div>

      {/* Plan cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-16">
        {PLANS.map((plan) => {
          const isFree = plan.status === 'active';
          return (
            <div
              key={plan.id}
              className="rounded-lg border flex flex-col p-6 relative"
              style={{
                backgroundColor: 'var(--gh-card)',
                borderColor: isFree
                  ? 'color-mix(in srgb, var(--gh-amber) 35%, var(--gh-border-subtle))'
                  : 'var(--gh-border-subtle)',
              }}
            >
              {(plan as { isPopular?: boolean }).isPopular && (
                <span
                  className="absolute -top-3 left-1/2 -translate-x-1/2 text-xs font-semibold px-3 py-0.5 rounded-full"
                  style={{
                    backgroundColor: 'var(--gh-amber)',
                    color: 'var(--gh-bg)',
                  }}
                >
                  Popular
                </span>
              )}

              <div className="mb-4">
                <div className="flex items-center justify-between mb-1">
                  <h2 className="text-base font-semibold text-gh-text">{plan.name}</h2>
                  {!isFree && (
                    <span
                      className="text-xs px-2 py-0.5 rounded-full border"
                      style={{
                        color: 'var(--gh-muted)',
                        borderColor: 'var(--gh-border)',
                        backgroundColor: 'var(--gh-raised)',
                      }}
                    >
                      Coming soon
                    </span>
                  )}
                </div>
                <p className="text-xs text-gh-subtle">{plan.periodLabel}</p>
                {plan.note && (
                  <p className="text-xs text-gh-subtle mt-1 italic">{(plan as { note?: string }).note}</p>
                )}
              </div>

              <ul className="space-y-2.5 flex-1 mb-6">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-gh-muted">
                    <Check
                      size={14}
                      strokeWidth={2}
                      className="mt-0.5 shrink-0"
                      style={{ color: isFree ? 'var(--gh-green)' : 'var(--gh-subtle)' }}
                    />
                    {f}
                  </li>
                ))}
              </ul>

              {isFree ? (
                <Link
                  href="/app/scanner"
                  className="inline-flex items-center justify-center h-9 px-4 rounded-md text-sm font-semibold transition-colors no-underline"
                  style={{ backgroundColor: 'var(--gh-amber)', color: 'var(--gh-bg)' }}
                >
                  Start free
                </Link>
              ) : (
                <button
                  disabled
                  className="inline-flex items-center justify-center h-9 px-4 rounded-md text-sm font-medium cursor-not-allowed"
                  style={{
                    backgroundColor: 'var(--gh-raised)',
                    color: 'var(--gh-subtle)',
                    border: '1px solid var(--gh-border)',
                  }}
                >
                  Notify me
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Comparison table */}
      <section aria-labelledby="comparison-heading" className="mb-16">
        <h2 id="comparison-heading" className="text-xl font-bold text-gh-text mb-6">
          Plan comparison
        </h2>
        <div className="overflow-x-auto rounded-lg border border-gh-border-subtle">
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-left border-b border-gh-border-subtle"
                style={{ backgroundColor: 'var(--gh-surface)' }}
              >
                <th className="px-4 py-3 text-gh-muted font-medium">Feature</th>
                {PLANS.map((p) => (
                  <th key={p.id} className="px-4 py-3 text-gh-muted font-medium">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                {
                  label: 'AI requests/day',
                  values: PLANS.map((p) => p.aiPerDay.toString()),
                },
                {
                  label: 'MCP calls/day',
                  values: PLANS.map((p) => p.mcpPerDay.toLocaleString()),
                },
                {
                  label: 'Watchlist assets',
                  values: PLANS.map((p) => p.watchlistAssets.toLocaleString()),
                },
                {
                  label: 'Wallet watchlists',
                  values: PLANS.map((p) => p.walletWatchlists.toString()),
                },
                {
                  label: 'Token history',
                  values: PLANS.map((p) =>
                    p.historyDays === 1 ? '24h' : `${p.historyDays}d`
                  ),
                },
              ].map((row) => (
                <tr
                  key={row.label}
                  className="border-b border-gh-border-subtle last:border-0 hover:bg-gh-card-hover transition-colors"
                  style={{ backgroundColor: 'var(--gh-card)' }}
                >
                  <td className="px-4 py-3 text-gh-muted">{row.label}</td>
                  {row.values.map((v, i) => (
                    <td key={i} className="px-4 py-3 text-gh-text font-mono tabular-nums">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Billing FAQ */}
      <section aria-labelledby="billing-faq-heading">
        <h2 id="billing-faq-heading" className="text-xl font-bold text-gh-text mb-6">
          Billing questions
        </h2>
        <div className="space-y-4 max-w-2xl">
          {BILLING_FAQ.map((item) => (
            <div
              key={item.q}
              className="rounded-lg border p-5"
              style={{
                backgroundColor: 'var(--gh-card)',
                borderColor: 'var(--gh-border-subtle)',
              }}
            >
              <h3 className="text-sm font-semibold text-gh-text mb-2">{item.q}</h3>
              <p className="text-sm text-gh-muted leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
