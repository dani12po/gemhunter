import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service — Gem Hunter',
  description: 'Gem Hunter Terms of Service draft.',
  alternates: { canonical: 'https://gemhunter.app/legal/terms' },
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <main id="main-content" className="max-w-[800px] mx-auto px-4 md:px-6 py-16">
      {/* Draft banner */}
      <div
        className="rounded-lg border p-4 mb-8"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--gh-amber) 8%, transparent)',
          borderColor: 'color-mix(in srgb, var(--gh-amber) 25%, transparent)',
        }}
      >
        <p className="text-sm font-semibold text-gh-text mb-1">
          Draft — review by counsel before launch
        </p>
        <p className="text-sm text-gh-muted">
          This is a preliminary draft. It has not been reviewed by a legal professional and does not
          constitute legal advice. Do not rely on this document until finalized and reviewed.
        </p>
      </div>

      <h1 className="text-3xl font-bold text-gh-text mb-2">Terms of Service</h1>
      <p className="text-sm text-gh-subtle mb-8">Last updated: draft — not yet effective</p>

      <div className="space-y-8 text-sm text-gh-muted leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">1. Acceptance of Terms</h2>
          <p>
            By accessing or using Gem Hunter (&ldquo;the Service&rdquo;), you agree to be bound by
            these Terms of Service. If you do not agree, do not use the Service.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">2. Description of Service</h2>
          <p>
            Gem Hunter is a non-custodial Solana token discovery and analysis tool. It provides
            market data, on-chain risk signals, swap facilitation via Jupiter, and liquidity tools
            via Raydium. The Service does not constitute financial advice.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">3. Non-Custodial Nature</h2>
          <p>
            Gem Hunter does not hold, store, or have access to your private keys, seed phrases, or
            digital assets. All transactions are signed locally by your wallet. You are solely
            responsible for the security of your wallet and any transactions you sign.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">4. No Financial Advice</h2>
          <p>
            Nothing on this platform constitutes financial, investment, legal, or tax advice. Risk
            scores are algorithmic estimates based on on-chain signals and are provided for
            informational purposes only. Past performance of any token does not predict future
            results.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">5. Risk Disclosure</h2>
          <p>
            Cryptocurrency trading involves significant financial risk. Early-stage tokens can be
            highly volatile and illiquid. You can lose some or all of your funds. See the{' '}
            <a href="/legal/risk" className="text-gh-text hover:underline">
              Risk Disclosure
            </a>{' '}
            for full details. {/* TODO: counsel to review and expand */}
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">6. Data and Privacy</h2>
          <p>
            Your scanner preferences and watchlists are stored locally in your browser. No personal
            data is collected without your consent. See the{' '}
            <a href="/legal/privacy" className="text-gh-text hover:underline">
              Privacy Policy
            </a>{' '}
            for details.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">
            7. Third-Party Services
          </h2>
          <p>
            The Service integrates DexScreener (market data), Jupiter (swap routing), Raydium
            (liquidity pools), and Solana RPC providers. Use of these services is subject to their
            respective terms. {/* TODO: add links to third-party terms */}
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">8. Fees</h2>
          <p>
            Gem Hunter charges a 0.5% platform fee on swaps executed through the Service. Network
            transaction fees (gas) are paid by you to the Solana network. When paid subscription
            plans become available, applicable plan fees will be disclosed before purchase.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">
            9. Limitation of Liability
          </h2>
          <p>
            To the maximum extent permitted by law, Gem Hunter and its operators are not liable for
            any financial loss, data loss, or other damages arising from use of the Service.{' '}
            {/* TODO: counsel to draft complete limitation clause */}
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">10. Changes to Terms</h2>
          <p>
            We may update these Terms at any time. Continued use of the Service after changes
            constitutes acceptance of the new Terms. {/* TODO: notification mechanism */}
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">11. Governing Law</h2>
          <p>
            {/* TODO: specify jurisdiction after legal review */}
            Governing law and jurisdiction to be specified after legal review.
          </p>
        </section>
      </div>
    </main>
  );
}
