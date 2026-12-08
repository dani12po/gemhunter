import * as React from 'react';
import Link from 'next/link';
import { KeyRound, PenLine, Database, ExternalLink, type LucideIcon } from 'lucide-react';
import { SECURITY_POINTS } from '@/content/landing';

const ICONS: LucideIcon[] = [KeyRound, PenLine, Database, ExternalLink];

export function SecuritySection() {
  return (
    <section
      aria-labelledby="security-heading"
      className="py-16 md:py-20 border-t border-gh-border-subtle"
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="mb-10 text-center">
          <h2
            id="security-heading"
            className="text-2xl md:text-3xl font-bold text-gh-text mb-3"
          >
            Non-custodial by design
          </h2>
          <p className="text-gh-muted text-base max-w-xl mx-auto">
            Gem Hunter never holds your funds or keys. Every transaction is signed in your wallet.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 max-w-3xl mx-auto">
          {SECURITY_POINTS.map((point, i) => {
            const Icon: LucideIcon = ICONS[i] ?? KeyRound;
            return (
              <div
                key={point.title}
                className="flex gap-4 rounded-lg border p-5"
                style={{
                  backgroundColor: 'var(--gh-card)',
                  borderColor: 'var(--gh-border-subtle)',
                }}
              >
                <span
                  className="p-2 rounded-md h-fit shrink-0"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--gh-green) 10%, transparent)',
                    color: 'var(--gh-green)',
                  }}
                >
                  <Icon size={18} strokeWidth={1.75} />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-gh-text mb-1">{point.title}</h3>
                  <p className="text-sm text-gh-muted leading-relaxed">{point.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 text-center">
          <Link
            href="/security"
            className="text-sm font-medium no-underline hover:underline"
            style={{ color: 'var(--gh-blue)' }}
          >
            Read the full security model →
          </Link>
        </div>
      </div>
    </section>
  );
}
