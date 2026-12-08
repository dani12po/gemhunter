import * as React from 'react';
import Link from 'next/link';
import { FINAL_CTA } from '@/content/landing';

export function FinalCta() {
  return (
    <section
      aria-labelledby="final-cta-heading"
      className="py-16 md:py-20 border-t border-gh-border-subtle text-center"
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6">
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
