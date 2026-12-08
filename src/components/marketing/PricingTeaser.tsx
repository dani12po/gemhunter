import * as React from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { PRICING_TEASER } from '@/content/landing';

export function PricingTeaser() {
  return (
    <section
      aria-labelledby="pricing-heading"
      className="py-16 md:py-20 border-t border-gh-border-subtle"
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="mb-10 text-center">
          <h2
            id="pricing-heading"
            className="text-2xl md:text-3xl font-bold text-gh-text mb-3"
          >
            Plans
          </h2>
          <p className="text-gh-muted text-base max-w-xl mx-auto">
            Free tier available now. Paid plans are coming when the on-chain subscription program launches.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PRICING_TEASER.plans.map((plan) => {
            const isFree = plan.status === 'active';
            return (
              <div
                key={plan.id}
                className="rounded-lg border p-5 flex flex-col gap-4 relative"
                style={{
                  backgroundColor: isFree ? 'var(--gh-card)' : 'var(--gh-surface)',
                  borderColor: isFree
                    ? 'color-mix(in srgb, var(--gh-amber) 35%, var(--gh-border-subtle))'
                    : 'var(--gh-border-subtle)',
                  opacity: isFree ? 1 : 0.75,
                }}
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-gh-text">{plan.name}</span>
                    {!isFree && (
                      <span
                        className="text-xs font-semibold px-2 py-0.5 rounded-full border"
                        style={{
                          color: 'var(--gh-muted)',
                          borderColor: 'var(--gh-border)',
                          backgroundColor: 'var(--gh-raised)',
                        }}
                      >
                        Coming soon
                      </span>
                    )}
                    {isFree && (
                      <span
                        className="text-xs font-semibold px-2 py-0.5 rounded-full"
                        style={{
                          color: 'var(--gh-green)',
                          backgroundColor: 'color-mix(in srgb, var(--gh-green) 12%, transparent)',
                        }}
                      >
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gh-subtle">
                    {plan.aiPerDay} AI req/day · {plan.mcpPerDay.toLocaleString()} MCP calls/day
                  </p>
                </div>

                <ul className="flex flex-col gap-2 flex-1">
                  {plan.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2 text-sm text-gh-muted">
                      <Check
                        size={14}
                        strokeWidth={2}
                        className="mt-0.5 shrink-0"
                        style={{ color: isFree ? 'var(--gh-green)' : 'var(--gh-subtle)' }}
                      />
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <p className="mt-6 text-center text-xs text-gh-subtle">{PRICING_TEASER.note}</p>

        <div className="mt-5 text-center">
          <Link
            href="/pricing"
            className="text-sm font-medium no-underline hover:underline"
            style={{ color: 'var(--gh-blue)' }}
          >
            See full plan comparison →
          </Link>
        </div>
      </div>
    </section>
  );
}
