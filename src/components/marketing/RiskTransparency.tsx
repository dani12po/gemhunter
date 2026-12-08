import * as React from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { RISK_TRANSPARENCY } from '@/content/landing';

export function RiskTransparency() {
  return (
    <section
      aria-labelledby="risk-transparency-heading"
      className="py-16 md:py-20 border-t border-gh-border-subtle"
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="mb-10 text-center">
          <h2
            id="risk-transparency-heading"
            className="text-2xl md:text-3xl font-bold text-gh-text mb-3"
          >
            {RISK_TRANSPARENCY.title}
          </h2>
          <p className="text-gh-muted text-base max-w-xl mx-auto">
            We show you the signals and their limits — not a verdict.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* What we calculate */}
          <div
            className="rounded-lg border p-6"
            style={{
              backgroundColor: 'var(--gh-card)',
              borderColor: 'var(--gh-border-subtle)',
            }}
          >
            <h3
              className="text-sm font-semibold uppercase tracking-wider mb-4 flex items-center gap-2"
              style={{ color: 'var(--gh-green)' }}
            >
              <CheckCircle2 size={16} strokeWidth={1.75} />
              What we calculate
            </h3>
            <ul className="space-y-3">
              {RISK_TRANSPARENCY.calculated.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-gh-muted">
                  <span
                    className="mt-0.5 w-1 h-1 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--gh-green)', marginTop: '8px' }}
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Limitations */}
          <div
            className="rounded-lg border p-6"
            style={{
              backgroundColor: 'var(--gh-card)',
              borderColor: 'color-mix(in srgb, var(--gh-amber) 25%, var(--gh-border-subtle))',
            }}
          >
            <h3
              className="text-sm font-semibold uppercase tracking-wider mb-4 flex items-center gap-2"
              style={{ color: 'var(--gh-amber)' }}
            >
              <AlertTriangle size={16} strokeWidth={1.75} />
              What we don&apos;t know
            </h3>
            <ul className="space-y-3">
              {RISK_TRANSPARENCY.limitations.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-gh-muted">
                  <span
                    className="shrink-0"
                    style={{ color: 'var(--gh-amber)', marginTop: '2px' }}
                    aria-hidden="true"
                  >
                    ·
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-gh-subtle max-w-2xl mx-auto">
          Risk scores are algorithmic estimates. They are not financial advice. Always conduct your own research before trading.
        </p>
      </div>
    </section>
  );
}
