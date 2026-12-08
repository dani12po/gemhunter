'use client';

import * as React from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';

const NAV_LINKS = [
  { label: 'Features', href: '/#features' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Security', href: '/security' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Developers', href: '/developers' },
];

export function MarketingNav() {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      {/* Skip to content */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[9999] focus:bg-gh-surface focus:text-gh-text focus:px-4 focus:py-2 focus:rounded-md focus:border focus:border-gh-amber"
      >
        Skip to content
      </a>

      <header
        className="sticky top-0 z-[200] border-b border-gh-border-subtle"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--gh-surface) 90%, transparent)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}
      >
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 flex items-center h-14 gap-6">
          <Logo size={20} />

          {/* Desktop nav */}
          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1 ml-4">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="px-3 py-1.5 text-sm text-gh-muted hover:text-gh-text transition-colors rounded-md hover:bg-gh-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gh-amber)]"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <Link
              href="/app/scanner"
              className="inline-flex items-center justify-center h-8 px-4 rounded-md text-xs font-semibold transition-colors no-underline"
              style={{ backgroundColor: 'var(--gh-amber)', color: 'var(--gh-bg)' }}
            >
              Launch App
            </Link>

            {/* Mobile hamburger */}
            <button
              className="md:hidden p-2 text-gh-muted hover:text-gh-text rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gh-amber)]"
              aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile drawer */}
        {open && (
          <div
            role="dialog"
            aria-label="Navigation menu"
            className="md:hidden border-t border-gh-border-subtle bg-gh-surface px-4 pb-4"
          >
            <nav className="flex flex-col gap-1 pt-3">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="px-3 py-2.5 text-sm text-gh-muted hover:text-gh-text rounded-md hover:bg-gh-card-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gh-amber)]"
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </Link>
              ))}
              <div className="mt-3 pt-3 border-t border-gh-border-subtle">
                <Link
                  href="/app/scanner"
                  className="flex items-center justify-center h-9 w-full rounded-md text-sm font-semibold transition-colors no-underline"
                  style={{ backgroundColor: 'var(--gh-amber)', color: 'var(--gh-bg)' }}
                  onClick={() => setOpen(false)}
                >
                  Launch App
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>
    </>
  );
}
