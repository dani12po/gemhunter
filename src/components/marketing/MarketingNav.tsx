'use client';

/**
 * MarketingNav — sticky navigation header.
 * P03 Task 5: adds blur + bg shrink on scroll (IntersectionObserver on hero exit,
 * toggles 'scrolled' class). Active section underline slides (CSS transition).
 */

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
  const [scrolled, setScrolled] = React.useState(false);
  const [activeHash, setActiveHash] = React.useState('');

  // Sentinel placed at bottom of hero — when it leaves viewport, nav "scrolled"
  React.useEffect(() => {
    const sentinel = document.getElementById('hero-scroll-sentinel');
    if (!sentinel) return;
    const obs = new IntersectionObserver(
      ([entry]) => setScrolled(!entry.isIntersecting),
      { threshold: 0 },
    );
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, []);

  // Track active section hash for underline animation
  React.useEffect(() => {
    function onHashChange() {
      setActiveHash(window.location.hash);
    }
    window.addEventListener('hashchange', onHashChange);
    setActiveHash(window.location.hash);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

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
        className="sticky top-0 z-[200] border-b border-gh-border-subtle transition-all duration-300"
        style={{
          backgroundColor: scrolled
            ? 'color-mix(in srgb, var(--gh-surface) 95%, transparent)'
            : 'color-mix(in srgb, var(--gh-surface) 80%, transparent)',
          backdropFilter: scrolled ? 'blur(16px)' : 'blur(8px)',
          WebkitBackdropFilter: scrolled ? 'blur(16px)' : 'blur(8px)',
          height: scrolled ? '52px' : '56px',
        }}
      >
        <div
          className="max-w-[1200px] mx-auto px-4 md:px-6 flex items-center gap-6"
          style={{ height: '100%' }}
        >
          <Logo size={scrolled ? 18 : 20} />

          {/* Desktop nav */}
          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1 ml-4">
            {NAV_LINKS.map((link) => {
              const isActive =
                link.href.startsWith('/#') && activeHash === link.href.slice(1);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="relative px-3 py-1.5 text-sm text-gh-muted hover:text-gh-text transition-colors rounded-md hover:bg-gh-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gh-amber)]"
                  onClick={() => setActiveHash(link.href.slice(1))}
                >
                  {link.label}
                  {/* Active underline */}
                  <span
                    className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full transition-all duration-200"
                    style={{
                      backgroundColor: 'var(--gh-amber)',
                      opacity: isActive ? 1 : 0,
                      transform: isActive ? 'scaleX(1)' : 'scaleX(0)',
                      transformOrigin: 'left',
                    }}
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <Link
              href="/app/scanner"
              className="inline-flex items-center justify-center rounded-md text-xs font-semibold transition-all duration-300 no-underline"
              style={{
                backgroundColor: 'var(--gh-amber)',
                color: 'var(--gh-bg)',
                height: scrolled ? '30px' : '32px',
                paddingLeft: scrolled ? '12px' : '16px',
                paddingRight: scrolled ? '12px' : '16px',
              }}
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
