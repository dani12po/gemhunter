/**
 * Admin Procurement View — dev/staging only.
 *
 * Shows the current provider procurement registry, estimated demand signals,
 * and ROI scores. All data shown here is read-only. No action on this page
 * triggers any spending, billing, or provider configuration change.
 *
 * SAFETY:
 * - Hidden in production via notFound().
 * - All demand signals marked 'estimated' — no real instrumentation exists yet.
 * - ROI scores are advisory only; every procurement decision requires owner approval.
 */
import { notFound } from 'next/navigation';
import {
  PageHeader,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Banner,
} from '@/components/ui';
import { DEFAULT_PROCUREMENT_REGISTRY } from '@/lib/providers/procurementDefaults';
import { scoreProviderROI } from '@/lib/providers/roiScoring';
import type { ProviderDemandSignals } from '@/lib/providers/roiScoring';
import type { ProviderProcurementConfig } from '@/lib/providers/procurement';

// ---------------------------------------------------------------------------
// Hide in production
// ---------------------------------------------------------------------------

export default function ProcurementAdminPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return <ProcurementView />;
}

// ---------------------------------------------------------------------------
// Estimated demand signals (no real instrumentation yet)
// ---------------------------------------------------------------------------

/**
 * All signals are 'estimated' because real circuit-breaker stats and structured
 * logs are not yet plumbed into this view. When real metrics are available,
 * replace these with measured values and set source: 'measured'.
 */
const ESTIMATED_SIGNALS: Record<string, ProviderDemandSignals> = {
  dexscreener: {
    dailyRequestCount: 0,
    failureRate: 0,
    missingDataRate: 0,
    staleCacheHitRate: 0,
    source: 'estimated',
  },
  'solana-rpc': {
    dailyRequestCount: 0,
    failureRate: 0,
    missingDataRate: 0,
    staleCacheHitRate: 0,
    source: 'estimated',
  },
  jupiter: {
    dailyRequestCount: 0,
    failureRate: 0,
    missingDataRate: 0,
    staleCacheHitRate: 0,
    source: 'estimated',
  },
  raydium: {
    dailyRequestCount: 0,
    failureRate: 0,
    missingDataRate: 0,
    staleCacheHitRate: 0,
    source: 'estimated',
  },
};

// ---------------------------------------------------------------------------
// Badge helpers
// ---------------------------------------------------------------------------

function approvalBadge(state: ProviderProcurementConfig['approvalState']) {
  switch (state) {
    case 'approved':
      return <Badge variant="positive">{state}</Badge>;
    case 'pending':
      return <Badge variant="warning">{state}</Badge>;
    case 'rejected':
      return <Badge variant="negative">{state}</Badge>;
    case 'expired':
      return <Badge variant="neutral">{state}</Badge>;
  }
}

function recommendationBadge(rec: string) {
  switch (rec) {
    case 'consider':
      return <Badge variant="warning">consider upgrade</Badge>;
    case 'hold':
      return <Badge variant="positive">hold</Badge>;
    case 'not-needed':
      return <Badge variant="neutral">not needed</Badge>;
    default:
      return <Badge variant="neutral">unknown</Badge>;
  }
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

function ProcurementView() {
  const { providers, lastUpdated } = DEFAULT_PROCUREMENT_REGISTRY;

  const scores = providers.map((p) => {
    const signals = ESTIMATED_SIGNALS[p.providerId] ?? {
      dailyRequestCount: 0,
      failureRate: 0,
      missingDataRate: 0,
      staleCacheHitRate: 0,
      source: 'estimated' as const,
    };
    return { config: p, score: scoreProviderROI(p, signals) };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Provider Procurement"
        subtitle={`Registry last updated: ${lastUpdated} · Dev/staging only`}
      />

      {/* Safety banner */}
      <Banner variant="warning">
        <strong>Read-only view.</strong> All procurement decisions require manual owner approval.
        No action on this page triggers any spending, billing, or provider configuration change.
        Demand signals below are <strong>estimated</strong> — real instrumentation has not been
        connected yet. See{' '}
        <a href="#docs" className="underline">
          linked documentation
        </a>{' '}
        for the full governance process.
      </Banner>

      {/* Provider registry table */}
      <Card>
        <CardHeader>
          <CardTitle>Registered Providers</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gh-border-subtle text-left text-gh-muted">
                  <th className="px-4 py-3 font-medium">Provider</th>
                  <th className="px-4 py-3 font-medium">Tier</th>
                  <th className="px-4 py-3 font-medium">Monthly Cost</th>
                  <th className="px-4 py-3 font-medium">Approval</th>
                  <th className="px-4 py-3 font-medium">Data Rights</th>
                  <th className="px-4 py-3 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {providers.map((p) => (
                  <tr key={p.providerId} className="border-b border-gh-border-subtle last:border-0">
                    <td className="px-4 py-3 font-mono text-xs text-gh-text">{p.providerId}</td>
                    <td className="px-4 py-3">
                      <Badge variant={p.tier === 'free' ? 'neutral' : 'info'}>{p.tier}</Badge>
                    </td>
                    <td className="px-4 py-3 text-gh-muted">
                      {p.monthlyCostUsd === 0 ? '$0 (free)' : `$${p.monthlyCostUsd.toFixed(2)}`}
                    </td>
                    <td className="px-4 py-3">{approvalBadge(p.approvalState)}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {p.dataRights.map((right) => (
                          <Badge key={right} variant="neutral" size="sm">
                            {right}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-xs text-gh-muted">{p.notes ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Demand signals */}
      <Card>
        <CardHeader>
          <CardTitle>Demand Signals</CardTitle>
        </CardHeader>
        <CardContent>
          <Banner variant="info" className="mb-4">
            All demand signals are <strong>estimated</strong> (source: &apos;estimated&apos;).
            Real circuit-breaker stats and structured provider logs have not been connected to this
            view yet. Do not use these values to make procurement decisions until real measurements
            are available.
          </Banner>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gh-border-subtle text-left text-gh-muted">
                  <th className="px-4 py-3 font-medium">Provider</th>
                  <th className="px-4 py-3 font-medium">Daily Requests</th>
                  <th className="px-4 py-3 font-medium">Failure Rate</th>
                  <th className="px-4 py-3 font-medium">Missing Data</th>
                  <th className="px-4 py-3 font-medium">Stale Cache</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(ESTIMATED_SIGNALS).map(([id, sig]) => (
                  <tr key={id} className="border-b border-gh-border-subtle last:border-0">
                    <td className="px-4 py-3 font-mono text-xs text-gh-text">{id}</td>
                    <td className="px-4 py-3 text-gh-muted">{sig.dailyRequestCount}</td>
                    <td className="px-4 py-3 text-gh-muted">
                      {(sig.failureRate * 100).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-gh-muted">
                      {(sig.missingDataRate * 100).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-gh-muted">
                      {(sig.staleCacheHitRate * 100).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="warning">{sig.source}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* ROI scores */}
      <Card>
        <CardHeader>
          <CardTitle>ROI Scores</CardTitle>
        </CardHeader>
        <CardContent>
          <Banner variant="info" className="mb-4">
            ROI scores are computed from the estimated demand signals above.
            All scores show <strong>unknown</strong> until real measurements are connected.
            A &apos;consider&apos; score is advisory only — it does not authorise any spending.
          </Banner>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gh-border-subtle text-left text-gh-muted">
                  <th className="px-4 py-3 font-medium">Provider</th>
                  <th className="px-4 py-3 font-medium">Tier</th>
                  <th className="px-4 py-3 font-medium">Recommendation</th>
                  <th className="px-4 py-3 font-medium">Data Availability</th>
                  <th className="px-4 py-3 font-medium">Justification</th>
                </tr>
              </thead>
              <tbody>
                {scores.map(({ score }) => (
                  <tr key={score.providerId} className="border-b border-gh-border-subtle last:border-0">
                    <td className="px-4 py-3 font-mono text-xs text-gh-text">
                      {score.providerId}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="neutral">{score.currentTier}</Badge>
                    </td>
                    <td className="px-4 py-3">{recommendationBadge(score.upgradeRecommendation)}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={score.dataAvailability === 'measured' ? 'positive' : 'warning'}
                      >
                        {score.dataAvailability}
                      </Badge>
                    </td>
                    <td className="max-w-sm px-4 py-3 text-xs text-gh-muted">
                      {score.upgradeJustification.join(' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Documentation links */}
      <Card id="docs">
        <CardHeader>
          <CardTitle>Governance Documentation</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-gh-text">
            <li>
              <span className="font-medium">Data Licensing Policy — </span>
              <span className="text-gh-muted">
                docs/DATA_LICENSING_POLICY.md — provider terms review status and usage rules
              </span>
            </li>
            <li>
              <span className="font-medium">Revenue Allocation Framework — </span>
              <span className="text-gh-muted">
                docs/REVENUE_ALLOCATION_FRAMEWORK.md — allocation categories, trigger rules, and
                spending decision process
              </span>
            </li>
            <li>
              <span className="font-medium">Unit Economics — </span>
              <span className="text-gh-muted">
                docs/UNIT_ECONOMICS.md — MRR scenarios, contribution margins, and break-even analysis
              </span>
            </li>
            <li>
              <span className="font-medium">Procurement Registry — </span>
              <span className="text-gh-muted">
                src/lib/providers/procurementDefaults.ts — machine-readable provider approval records
              </span>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
