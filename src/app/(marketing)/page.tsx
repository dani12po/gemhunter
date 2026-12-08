import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Gem Hunter — Solana Token Scanner',
  description:
    'Real-time Solana token scanner with on-chain risk signals and non-custodial swaps.',
  alternates: {
    canonical: '/',
  },
};

// Landing page stub — full content in phase 05
export default function LandingPage() {
  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-24 text-center">
      <div className="mb-6">
        <svg
          width="56"
          height="56"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          className="mx-auto"
        >
          <polygon
            points="10,2 17,7 14,18 6,18 3,7"
            fill="none"
            stroke="var(--gh-amber)"
            strokeWidth="1.5"
          />
          <polygon
            points="10,2 17,7 10,10 3,7"
            fill="var(--gh-amber)"
            fillOpacity="0.3"
            stroke="var(--gh-amber)"
            strokeWidth="0.5"
          />
        </svg>
      </div>

      <h1 className="text-3xl md:text-5xl font-bold text-gh-text mb-4 tracking-tight">
        Gem Hunter
      </h1>

      <p className="text-gh-muted text-lg md:text-xl max-w-2xl mx-auto mb-10">
        Real-time Solana token scanner with on-chain risk signals and non-custodial swaps.
      </p>

      <div className="flex items-center justify-center gap-4">
        <Link
          href="/app/scanner"
          className="bg-gh-amber text-gh-bg px-6 py-3 rounded-md text-base font-semibold hover:bg-gh-amber-dim transition-colors no-underline"
        >
          Launch App
        </Link>
        <Link
          href="/developers"
          className="bg-gh-raised border border-gh-border text-gh-muted px-6 py-3 rounded-md text-base font-medium hover:text-gh-text transition-colors no-underline"
        >
          API Docs
        </Link>
      </div>

      <p className="mt-10 text-xs text-gh-subtle">
        Not financial advice. Early-stage token discovery tool — use at your own risk.
      </p>
    </div>
  );
}
