import * as React from 'react';
import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import { FOOTER_DISCLAIMER, FOOTER_LINKS } from '@/content/landing';

export function Footer() {
  return (
    <footer
      className="border-t border-gh-border-subtle mt-auto"
      style={{ backgroundColor: 'var(--gh-surface)' }}
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <Logo size={18} />
            <p className="mt-3 text-xs text-gh-subtle leading-relaxed max-w-[200px]">
              Early-stage Solana token discovery tool.
            </p>
          </div>

          {/* Product */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gh-subtle mb-3">
              Product
            </p>
            <ul className="space-y-2">
              {FOOTER_LINKS.product.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-gh-muted hover:text-gh-text transition-colors no-underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Developers */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gh-subtle mb-3">
              Developers
            </p>
            <ul className="space-y-2">
              {FOOTER_LINKS.developers.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-gh-muted hover:text-gh-text transition-colors no-underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gh-subtle mb-3">
              Legal
            </p>
            <ul className="space-y-2">
              {FOOTER_LINKS.legal.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-gh-muted hover:text-gh-text transition-colors no-underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-gh-border-subtle">
          <p className="text-xs text-gh-subtle leading-relaxed max-w-3xl mb-3">
            {FOOTER_DISCLAIMER}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-gh-subtle">
            <span>© {new Date().getFullYear()} Gem Hunter</span>
            <span>v0.5.0 · Solana Beta</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
