'use client';

/**
 * RiskEvidencePanel — ScoreBreakdown (Observed / Calculated / Unknown) for the
 * focused token, with the P06 AI-explanation placeholder (TrialGate gated).
 */

import * as React from 'react';
import { BrainCircuit } from 'lucide-react';
import { TerminalPanel } from '../TerminalPanel';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { useTerminal } from '../context';
import { TrialGate } from '@/components/entitlements/TrialGate';

interface EvidenceRow {
  label: string;
  observed: React.ReactNode;
  calculated: React.ReactNode;
  unknown: React.ReactNode;
}

function cell(value: string | null): React.ReactNode {
  if (value == null) {
    return <span className="text-gh-subtle">Unknown</span>;
  }
  return <span className="font-mono text-gh-text">{value}</span>;
}

export function RiskEvidencePanel() {
  const [expanded, setExpanded] = React.useState(false);
  const { selectedToken } = useTerminal();

  const token = selectedToken;
  const riskDetails = token?.risk?.details;

  const rows: EvidenceRow[] = token
    ? [
        {
          label: 'Mint authority',
          observed: cell(
            riskDetails ? (riskDetails.mintAuthorityRevoked ? 'revoked' : 'active') : null,
          ),
          calculated: <span className="text-gh-muted">risk weight: high</span>,
          unknown: <span className="text-gh-subtle">—</span>,
        },
        {
          label: 'Freeze authority',
          observed: cell(
            riskDetails ? (riskDetails.freezeAuthorityRevoked ? 'revoked' : 'active') : null,
          ),
          calculated: <span className="text-gh-muted">risk weight: medium</span>,
          unknown: <span className="text-gh-subtle">—</span>,
        },
        {
          label: 'Top-10 holders',
          observed: cell(
            token.top10HolderPercent != null ? `${token.top10HolderPercent.toFixed(2)}%` : null,
          ),
          calculated: <span className="text-gh-muted">thresholds 50% / 80%</span>,
          unknown:
            token.top10HolderPercent == null ? (
              <span className="text-gh-subtle">Not fetched (includes pool/vault est.)</span>
            ) : null,
        },
        {
          label: 'Liquidity lock',
          observed: cell(null),
          calculated: <span className="text-gh-muted">no constant weight</span>,
          unknown: <span className="text-gh-subtle">Unknown — no on-chain lock evidence</span>,
        },
      ]
    : [];

  return (
    <TerminalPanel
      title="Risk Evidence"
      source="Heuristic scoring"
      updatedAt={token ? Date.now() : 0}
      paused
      onTogglePause={() => void 0}
      onRefresh={() => void 0}
      expanded={expanded}
      onToggleExpand={() => setExpanded((e) => !e)}
    >
      {!token && (
        <EmptyState
          title="No token selected"
          description="Select a token to view its risk evidence breakdown."
        />
      )}

      {token && (
        <div className="space-y-3 p-3">
          {/* Evidence table */}
          <div className="overflow-hidden rounded border border-gh-border-subtle">
            <div className="grid grid-cols-4 gap-px bg-gh-border-subtle text-[9px] uppercase tracking-wider text-gh-subtle">
              <div className="bg-gh-surface px-2 py-1.5">Signal</div>
              <div className="bg-gh-surface px-2 py-1.5">Observed</div>
              <div className="bg-gh-surface px-2 py-1.5">Calculated</div>
              <div className="bg-gh-surface px-2 py-1.5">Unknown</div>
            </div>
            {rows.map((row) => (
              <div key={row.label} className="grid grid-cols-4 gap-px bg-gh-border-subtle text-[10px]">
                <div className="bg-gh-surface px-2 py-1.5 text-gh-muted">{row.label}</div>
                <div className="bg-gh-surface px-2 py-1.5">{row.observed}</div>
                <div className="bg-gh-surface px-2 py-1.5">{row.calculated}</div>
                <div className="bg-gh-surface px-2 py-1.5">{row.unknown}</div>
              </div>
            ))}
          </div>

          {/* Score badge */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gh-muted">Overall risk</span>
            {token.risk && (
              <Badge
                variant={
                  token.risk.score === 'HIGH'
                    ? 'negative'
                    : token.risk.score === 'MEDIUM'
                      ? 'warning'
                      : 'positive'
                }
                size="sm"
              >
                {token.risk.score}
              </Badge>
            )}
          </div>

          {/* AI placeholder (P06) — gated with TrialGate */}
          <TrialGate feature="ai.deep_research" resourceKey={token.address}>
            <div className="rounded border border-dashed border-gh-border px-3 py-3 text-center">
              <BrainCircuit size={16} className="mx-auto mb-1 text-gh-subtle" />
              <p className="text-xs text-gh-muted">AI deep research available with Pro plan</p>
            </div>
          </TrialGate>

          <p className="text-[10px] text-gh-subtle">
            Scores are heuristic indicators, not investment advice. &quot;Unknown&quot; means the data
            could not be determined — it does not mean safe.
          </p>
        </div>
      )}
    </TerminalPanel>
  );
}
