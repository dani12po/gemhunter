import React from 'react';
import Link from 'next/link';

// MarketingNav — stub (populated in phase 05)
function MarketingNav() {
  return (
    <header className="bg-gh-surface border-b border-gh-border-subtle sticky top-0 z-40">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 flex items-center gap-6 h-14">
        <Link href="/" className="flex items-center gap-2 no-underline">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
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
          <span className="text-gh-text font-semibold text-sm">Gem Hunter</span>
        </Link>

        <nav className="hidden md:flex items-center gap-4 text-sm text-gh-muted">
          <a href="/pricing" className="hover:text-gh-text transition-colors">
            Pricing
          </a>
          <a href="/developers" className="hover:text-gh-text transition-colors">
            Developers
          </a>
          <a href="/security" className="hover:text-gh-text transition-colors">
            Security
          </a>
        </nav>

        <div className="ml-auto">
          <a
            href="/app/scanner"
            className="bg-gh-amber text-gh-bg px-4 py-1.5 rounded-md text-sm font-semibold hover:bg-gh-amber-dim transition-colors no-underline"
          >
            Launch App
          </a>
        </div>
      </div>
    </header>
  );
}

// Footer — stub (populated in phase 05)
function Footer() {
  return (
    <footer className="bg-gh-surface border-t border-gh-border-subtle mt-auto">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <polygon
                points="10,2 17,7 14,18 6,18 3,7"
                fill="none"
                stroke="var(--gh-amber)"
                strokeWidth="1.5"
              />
            </svg>
            <span className="text-gh-muted text-sm">Gem Hunter</span>
          </div>
          <nav className="flex flex-wrap gap-4 text-xs text-gh-subtle">
            <a href="/legal/terms" className="hover:text-gh-muted transition-colors">
              Terms
            </a>
            <a href="/legal/privacy" className="hover:text-gh-muted transition-colors">
              Privacy
            </a>
            <a href="/legal/risk" className="hover:text-gh-muted transition-colors">
              Risk Disclosure
            </a>
            <a href="/security" className="hover:text-gh-muted transition-colors">
              Security
            </a>
          </nav>
          <p className="text-xs text-gh-subtle">
            Not financial advice. Early-stage token discovery only.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gh-bg text-gh-text flex flex-col">
      <MarketingNav />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
