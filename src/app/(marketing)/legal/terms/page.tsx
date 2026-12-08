import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Gem Hunter Terms of Service.',
  alternates: { canonical: '/legal/terms' },
};

export default function TermsPage() {
  return (
    <div className="max-w-[800px] mx-auto px-4 md:px-6 py-16">
      <h1 className="text-3xl font-bold text-gh-text mb-4">Terms of Service</h1>
      <p className="text-gh-muted">Full terms — coming soon.</p>
    </div>
  );
}
