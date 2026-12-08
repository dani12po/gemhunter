import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Risk Disclosure — Gem Hunter',
  description:
    'Full risk disclosure for Gem Hunter. Early-stage token trading involves extreme risk.',
  alternates: { canonical: 'https://gemhunter.app/legal/risk' },
  robots: { index: true, follow: true },
};

export default function RiskPage() {
  return (
    <main id="main-content" className="max-w-[800px] mx-auto px-4 md:px-6 py-16">
      <h1 className="text-3xl font-bold text-gh-text mb-2">Risk Disclosure</h1>
      <p className="text-sm text-gh-subtle mb-8">
        Read this carefully before trading any token discovered through Gem Hunter.
      </p>

      <div className="space-y-8 text-sm text-gh-muted leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">1. Financial risk</h2>
          <p>
            <strong className="text-gh-text">Trading early-stage tokens involves extreme financial risk.</strong>{' '}
            You can lose some or all of the funds you use to purchase tokens. Never trade with funds
            you cannot afford to lose entirely.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">2. Not financial advice</h2>
          <p>
            Gem Hunter provides market data and analytical tools. Nothing on this platform
            constitutes financial, investment, legal, or tax advice. Risk scores are algorithmic
            estimates, not recommendations to buy or sell.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">3. Data limitations</h2>
          <ul className="space-y-2 pl-4 list-disc">
            <li>
              Market data from DexScreener may be stale, incomplete, or artificially inflated by
              wash trading.
            </li>
            <li>
              On-chain signals (holder concentration, liquidity depth) represent a snapshot at
              query time and can change rapidly.
            </li>
            <li>
              Liquidity lock status is not verifiable on-chain through our current implementation.
              A conservative penalty is applied to all tokens regardless.
            </li>
            <li>
              Wallet transaction history is partial — the app does not use an indexer and may miss
              transactions.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">4. Score limitations</h2>
          <p>
            Risk scores are produced by an algorithm that weighs on-chain signals. They are not
            predictions of future price performance. A score of &ldquo;Low risk&rdquo; does not
            mean a token is safe or that you will profit. Token creators can deliberately structure
            on-chain data to score well.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">5. Smart contract risk</h2>
          <p>
            Swaps are routed through Jupiter aggregator and Raydium pools. These are third-party
            smart contracts. Gem Hunter does not control or verify these contracts. Smart contracts
            may contain vulnerabilities or be exploited.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">6. Subscription risk</h2>
          <p>
            The on-chain subscription program is not yet deployed. Paid plan features are not
            currently available. When billing launches, on-chain purchases are final by nature of
            blockchain transactions.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">7. Regulatory risk</h2>
          <p>
            Cryptocurrency regulation varies by jurisdiction and is evolving. Using this tool or
            trading tokens may be restricted or illegal in your jurisdiction. You are responsible
            for understanding and complying with applicable laws.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">8. Summary disclaimer</h2>
          <div
            className="rounded-lg border p-4 text-sm"
            style={{
              backgroundColor: 'var(--gh-card)',
              borderColor: 'var(--gh-border-subtle)',
            }}
          >
            <p>
              Gem Hunter provides market data and tools, not financial advice. Crypto assets are
              volatile and you can lose all of your funds. Early-stage token trading carries extreme
              risk. Always conduct your own research. This tool is provided &ldquo;as is&rdquo;
              without warranty of any kind.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
