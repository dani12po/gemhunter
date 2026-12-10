/**
 * LiveSnapshot — server component that renders only when market summary is available.
 * P03 Task 5: AnimatedNumber wrapper (client component) for token count / stats.
 * Hides entirely if getMarketSummary() returns null/error — no placeholder zeros.
 */

import * as React from 'react';
import { getMarketSummary } from '@/lib/market/summary';
import { LiveSnapshotClient } from './LiveSnapshotClient';

export async function LiveSnapshot() {
  let summary = null;
  try {
    summary = await getMarketSummary();
  } catch {
    return null;
  }

  if (!summary) return null;

  return (
    <LiveSnapshotClient
      tokensScanned={summary.tokensScanned}
      topGainerSymbol={summary.topGainerSymbol}
      topGainerPercent={summary.topGainerPercent}
      topNarrative={summary.topNarrative}
      updatedAt={summary.updatedAt}
      source={summary.source}
    />
  );
}
