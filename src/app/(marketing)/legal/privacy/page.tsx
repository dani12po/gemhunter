import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy — Gem Hunter',
  description: 'Gem Hunter Privacy Policy draft. How we handle your data.',
  alternates: { canonical: 'https://gemhunter.app/legal/privacy' },
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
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
          This is a preliminary draft and has not been reviewed by a legal professional.
        </p>
      </div>

      <h1 className="text-3xl font-bold text-gh-text mb-2">Privacy Policy</h1>
      <p className="text-sm text-gh-subtle mb-8">Last updated: draft — not yet effective</p>

      <div className="space-y-8 text-sm text-gh-muted leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">1. Overview</h2>
          <p>
            Gem Hunter is designed to minimize data collection. We do not operate user accounts and
            do not store personal information on our servers. This policy describes what data is
            processed and how.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">2. Data stored locally</h2>
          <p className="mb-3">
            The following data is stored only in your browser&apos;s localStorage and never
            transmitted to our servers:
          </p>
          <ul className="space-y-1.5 pl-4 list-disc">
            <li>Scanner filter presets (<code className="text-xs">scanner_filter</code>)</li>
            <li>Persisted token watchlist (<code className="text-xs">scanner_persisted_tokens</code>)</li>
            <li>UI preferences (sidebar state, theme)</li>
          </ul>
          <p className="mt-3">
            You can clear this data at any time by clearing your browser&apos;s localStorage for
            this domain.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">3. Data we process</h2>
          <p className="mb-3">
            When you use the Service, the following data is processed transiently (not stored
            permanently):
          </p>
          <ul className="space-y-1.5 pl-4 list-disc">
            <li>
              <strong className="text-gh-text">Wallet address (public key)</strong> — used to look
              up on-chain data and subscription status. Not linked to any personal identity.
            </li>
            <li>
              <strong className="text-gh-text">Auth proof token</strong> — a short-lived (5-minute)
              HMAC token derived from your wallet signature. Not stored server-side.
            </li>
            <li>
              <strong className="text-gh-text">API request metadata</strong> — standard server logs
              may include IP address and request path for rate limiting and abuse prevention.
              {/* TODO: specify retention policy */}
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">4. Third-party services</h2>
          <p className="mb-3">
            The Service makes requests to third-party services on your behalf:
          </p>
          <ul className="space-y-2 pl-4 list-disc">
            <li>
              <strong className="text-gh-text">DexScreener</strong> — token market data. Your
              browser may directly fetch data from DexScreener APIs.
            </li>
            <li>
              <strong className="text-gh-text">Jupiter Aggregator</strong> — swap routing and
              quotes. Swap parameters are sent to Jupiter for routing.
            </li>
            <li>
              <strong className="text-gh-text">Solana RPC</strong> — on-chain data (balances,
              token metadata, transaction history). Your public key is transmitted.
            </li>
            <li>
              <strong className="text-gh-text">Pinata (IPFS)</strong> — token metadata images
              may be served via Pinata gateway.
              {/* TODO: confirm Pinata usage and add their privacy link */}
            </li>
          </ul>
          <p className="mt-3">
            These services have their own privacy policies. We do not control how they process
            requests.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">5. Cookies and tracking</h2>
          <p>
            Gem Hunter does not use tracking cookies, analytics scripts, or advertising pixels.
            {/* TODO: verify after adding any analytics in future phases */}
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">6. Data retention</h2>
          <p>
            Server access logs are retained for a limited period for security and debugging
            purposes. {/* TODO: specify retention period after legal review */}
            No user profile data is retained.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">7. Your rights</h2>
          <p>
            Since we do not store personal data beyond transient logs, there is no personal profile
            to delete or export. For log deletion requests or other privacy inquiries, contact us at{' '}
            <span
              className="font-mono text-xs rounded px-1 text-gh-text"
              style={{ backgroundColor: 'var(--gh-raised)' }}
            >
              privacy@[your-domain]
            </span>{' '}
            {/* TODO: set actual contact before launch */}
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gh-text mb-3">8. Changes to this policy</h2>
          <p>
            We may update this Privacy Policy. Continued use of the Service after changes
            constitutes acceptance.
          </p>
        </section>
      </div>
    </main>
  );
}
