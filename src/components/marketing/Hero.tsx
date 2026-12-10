'use client';

/**
 * Hero — landing hero section.
 * 'use client' is required because we use next/dynamic with ssr:false for HeroBackground.
 */
import * as React from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { HERO } from '@/content/landing';
import { ProductPreview } from './ProductPreview';

/**
 * HeroBackground is loaded only on the client, after the static CSS fallback
 * renders. This keeps LCP clean — the gradient mesh is CSS and shows immediately.
 * ssr:false prevents hydration mismatch for canvas.
 */
const HeroBackground = dynamic(
  () =>
    import('./HeroBackground').then((m) => ({ default: m.HeroBackgroundCanvas })),
  { ssr: false },
);

export function Hero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-hidden"
    >
      {/*
        Static CSS fallback (visible immediately, before JS, for no-JS / reduced-motion).
        HeroBackgroundCanvas replaces / overlays this once hydrated.
      */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            'radial-gradient(ellipse 60% 50% at 20% 50%, color-mix(in srgb, var(--gh-amber) 6%, transparent), transparent)',
            'radial-gradient(ellipse 50% 60% at 80% 30%, color-mix(in srgb, var(--gh-green) 4%, transparent), transparent)',
            'radial-gradient(ellipse 40% 40% at 50% 80%, color-mix(in srgb, var(--gh-purple) 5%, transparent), transparent)',
          ].join(', '),
          zIndex: 0,
        }}
        aria-hidden="true"
      />

      {/* Animated canvas background — lazy loaded, no SSR */}
      <HeroBackground />

      <div
        className="relative max-w-[1200px] mx-auto px-4 md:px-6 py-16 md:py-24 lg:py-28"
        style={{ zIndex: 1 }}
      >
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
              style={{ fontSize: 'clamp(28px, 4.5vw, 46px)', lineHeight: 1.15 }}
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

          {/* Right: product preview — cursor parallax applied via CSS var */}
          <div
            className="lg:flex lg:justify-end"
            style={{
              transform:
                'translate(var(--parallax-x, 0px), var(--parallax-y, 0px))',
              transition: 'transform 60ms linear',
            }}
          >
            <ProductPreview />
          </div>
        </div>
      </div>
    </section>
  );
}
