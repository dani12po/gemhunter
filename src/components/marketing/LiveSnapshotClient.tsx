'use client';

/**
 * LiveSnapshotClient — client wrapper for LiveSnapshot.
 * Uses AnimatedNumber from P02 for animated counters.
 */

import * as React from 'react';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';

interface LiveSnapshotClientProps {
  tokensScanned: number;
  topGainerSymbol: string;
  topGainerPercent: number;
  topNarrative: string;
  updatedAt: number;
  source: string;
}

export function LiveSnapshotClient({
  tokensScanned,
  topGainerSymbol,
  topGainerPercent,
  topNarrative,
  updatedAt,
  source,
}: LiveSnapshotClientProps) {
  const ageSeconds = Math.floor((Date.now() - updatedAt) / 1000);

  return (
    <section aria-label="Live market snapshot" className="py-10">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div
            className="rounded-lg border border-gh-border-subtle p-4"
            style={{ backgroundColor: 'var(--gh-card)' }}
          >
            <p className="text-xs text-gh-subtle uppercase tracking-wider font-medium mb-1">
              Tokens scanned (24h)
            </p>
            <p className="text-2xl font-bold text-gh-text font-mono tabular-nums">
              <AnimatedNumber value={tokensScanned} format={(v) => Math.round(v).toLocaleString()} />
            </p>
          </div>

          <div
            className="rounded-lg border border-gh-border-subtle p-4"
            style={{ backgroundColor: 'var(--gh-card)' }}
          >
            <p className="text-xs text-gh-subtle uppercase tracking-wider font-medium mb-1">
              Top gainer (1h)
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums" style={{ color: 'var(--gh-green)' }}>
              {topGainerSymbol}{' '}
              <span className="text-base">
                +<AnimatedNumber value={topGainerPercent} format={(v) => `${v.toFixed(1)}%`} />
              </span>
            </p>
          </div>

          <div
            className="rounded-lg border border-gh-border-subtle p-4"
            style={{ backgroundColor: 'var(--gh-card)' }}
          >
            <p className="text-xs text-gh-subtle uppercase tracking-wider font-medium mb-1">
              Top narrative
            </p>
            <p className="text-lg font-semibold text-gh-text truncate">{topNarrative}</p>
          </div>
        </div>

        <p className="mt-3 text-xs text-gh-subtle text-center">
          Updated {ageSeconds}s ago · {source}
        </p>
      </div>
    </section>
  );
}
