import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Risk Disclosure',
  description:
    'Gem Hunter Risk Disclosure — trading early-stage tokens involves significant financial risk.',
  alternates: { canonical: '/legal/risk' },
};

export default function RiskPage() {
  return (
    <div className="max-w-[800px] mx-auto px-4 md:px-6 py-16">
      <h1 className="text-3xl font-bold text-gh-text mb-4">Risk Disclosure</h1>
      <div className="prose prose-invert text-gh-muted space-y-4 text-sm leading-relaxed">
        <p>
          <strong className="text-gh-text">Trading early-stage tokens involves significant financial risk.</strong> You
          can lose some or all of the funds you use to purchase tokens.
        </p>
        <p>
          Gem Hunter provides data and risk signals as informational tools only. Nothing on this
          platform constitutes financial, investment, legal, or tax advice.
        </p>
        <p>
          Past performance of any token is not indicative of future results. On-chain data shown may
          be delayed or incomplete. Risk scores are algorithmic estimates, not guarantees.
        </p>
        <p>Full risk disclosure — coming soon.</p>
      </div>
    </div>
  );
}
