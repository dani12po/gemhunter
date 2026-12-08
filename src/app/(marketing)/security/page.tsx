import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Security',
  description:
    'Gem Hunter security model — non-custodial, no private key storage, open-source risk analysis.',
  alternates: { canonical: '/security' },
};

export default function SecurityPage() {
  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-16">
      <h1 className="text-3xl font-bold text-gh-text mb-4">Security</h1>
      <p className="text-gh-muted max-w-2xl">
        Gem Hunter is non-custodial. We never store your private keys or seed phrases. All
        transactions are signed locally in your wallet. Detailed security documentation — coming in
        phase 05.
      </p>
    </div>
  );
}
