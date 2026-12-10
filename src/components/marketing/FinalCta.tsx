import * as React from 'react';
import Link from 'next/link';
import { FINAL_CTA, TRIAL_CTA } from '@/content/landing';

export function FinalCta() {
  return (
    <section
      aria-labelledby="final-cta-heading"
      className="py-16 md:py-20 border-t border-gh-border-subtle text-center"
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6">
        {/* Trial CTA */}
        <div
          className="inline-block mb-8 rounded-xl border px-6 py-5 max-w-lg w-full text-left"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--gh-amber) 6%, var(--gh-card))',
            borderColor: 'color-mix(in srgb, var(--gh-amber) 25%, transparent)',
          }}
        >
          <span
            className="text-xs font-semibold uppercase tracking-widest"
            style={{ color: 'var(--gh-amber)' }}
          >
            Free trial
          </span>
          <h3 className="text-lg font-bold text-gh-text mt-1 mb-2">{TRIAL_CTA.headline}</h3>
          <p className="text-sm text-gh-muted mb-4">{TRIAL_CTA.body}</p>
          <Link
            href="/app/scanner"
            className="inline-flex items-center justify-center h-9 px-5 rounded-md text-sm font-semibold transition-colors no-underline"
            style={{ backgroundColor: 'var(--gh-amber)', color: 'var(--gh-bg)' }}
          >
            {TRIAL_CTA.cta}
          </Link>
        </div>

        {/* Main CTA */}
        <h2
          id="final-cta-heading"
          className="text-2xl md:text-3xl font-bold text-gh-text mb-3"
        >
          {FINAL_CTA.heading}
        </h2>
        <p className="text-gh-muted text-base mb-8 max-w-md mx-auto">{FINAL_CTA.sub}</p>
        <Link
          href="/app/scanner"
          className="inline-flex items-center justify-center h-11 px-8 rounded-md text-sm font-semibold transition-colors no-underline"
          style={{ backgroundColor: 'var(--gh-amber)', color: 'var(--gh-bg)' }}
        >
          {FINAL_CTA.cta}
        </Link>
      </div>
    </section>
  );
}
