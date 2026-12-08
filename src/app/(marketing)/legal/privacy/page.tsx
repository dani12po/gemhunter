import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Gem Hunter Privacy Policy.',
  alternates: { canonical: '/legal/privacy' },
};

export default function PrivacyPage() {
  return (
    <div className="max-w-[800px] mx-auto px-4 md:px-6 py-16">
      <h1 className="text-3xl font-bold text-gh-text mb-4">Privacy Policy</h1>
      <p className="text-gh-muted">Full privacy policy — coming soon.</p>
    </div>
  );
}
