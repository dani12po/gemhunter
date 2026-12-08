import * as React from 'react';
import { getMarketSummary } from '@/lib/market/summary';

/**
 * Server Component — renders only when getMarketSummary() returns non-null.
 * Phase 05: stub returns null → this section is hidden.
 * Phase 06 will implement real data.
 */
export async function LiveSnapshot() {
  let summary = null;
  try {
    summary = await getMarketSummary();
  } catch {
    // Any error → hide section (no dummy data per spec)
    return null;
  }

  if (!summary) return null;

  const ageSeconds = Math.floor((Date.now() - summary.updatedAt) / 1000);

  return (
    <section aria-label="Live market snapshot" className="py-10">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg border border-gh-border-subtle p-4" style={{ backgroundColor: 'var(--gh-card)' }}>
            <p className="text-xs text-gh-subtle uppercase tracking-wider font-medium mb-1">
              Tokens scanned (24h)
            </p>
            <p className="text-2xl font-bold text-gh-text font-mono tabular-nums">
              {(summary.tokensScanned ?? summary.tokensScanned24h ?? 0).toLocaleString()}
            </p>
          </div>

          <div className="rounded-lg border border-gh-border-subtle p-4" style={{ backgroundColor: 'var(--gh-card)' }}>
            <p className="text-xs text-gh-subtle uppercase tracking-wider font-medium mb-1">
              Top gainer (1h)
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums" style={{ color: 'var(--gh-green)' }}>
              {summary.topGainerSymbol}{' '}
              <span className="text-base">+{summary.topGainerPercent.toFixed(1)}%</span>
            </p>
          </div>

          <div className="rounded-lg border border-gh-border-subtle p-4" style={{ backgroundColor: 'var(--gh-card)' }}>
            <p className="text-xs text-gh-subtle uppercase tracking-wider font-medium mb-1">
              Top narrative
            </p>
            <p className="text-lg font-semibold text-gh-text truncate">
              {summary.topNarrative}
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs text-gh-subtle text-center">
          Updated {ageSeconds}s ago · {summary.source}
        </p>
      </div>
    </section>
  );
}
