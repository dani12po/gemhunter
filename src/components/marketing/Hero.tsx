import * as React from 'react';
import Link from 'next/link';
import { HERO } from '@/content/landing';
import { ProductPreview } from './ProductPreview';

export function Hero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-hidden"
      style={{
        background:
          'radial-gradient(ellipse 60% 40% at 70% 50%, color-mix(in srgb, var(--gh-amber) 6%, transparent), transparent)',
      }}
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-16 md:py-24 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left: copy */}
          <div className="flex flex-col gap-6">
            {/* Eyebrow badge */}
            <span
              className="inline-flex items-center gap-1.5 self-start text-xs font-semibold uppercase tracking-widest rounded-full border px-3 py-1"
              style={{
                color: 'var(--gh-purple)',
                borderColor: 'color-mix(in srgb, var(--gh-purple) 30%, transparent)',
                backgroundColor: 'color-mix(in srgb, var(--gh-purple) 10%, transparent)',
              }}
            >
              {HERO.eyebrow}
            </span>

            <h1
              id="hero-heading"
              className="text-gh-text font-bold leading-tight tracking-tight"
              style={{ fontSize: 'clamp(32px, 5vw, 48px)', lineHeight: 1.15 }}
            >
              {HERO.h1}
            </h1>

            <p className="text-gh-muted text-base md:text-lg leading-relaxed max-w-lg">
              {HERO.sub}
            </p>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/app/scanner"
                className="inline-flex items-center justify-center h-11 px-6 rounded-md text-sm font-semibold transition-colors no-underline bg-gh-accent hover:bg-gh-accent-dim text-gh-bg"
              >
                {HERO.ctaPrimary}
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center h-11 px-6 rounded-md text-sm font-medium border transition-colors no-underline text-gh-muted hover:text-gh-text"
                style={{ borderColor: 'var(--gh-border)' }}
              >
                {HERO.ctaSecondary}
              </a>
            </div>

            <p className="text-xs text-gh-subtle">{HERO.trust}</p>
          </div>

          {/* Right: product preview */}
          <div className="lg:flex lg:justify-end">
            <ProductPreview />
          </div>
        </div>
      </div>
    </section>
  );
}
