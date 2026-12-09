'use client';
/**
 * ScoreBreakdown — displays opportunity and risk score details from scoring.ts.
 *
 * Rules:
 * - Never labels tokens as 'SAFE', 'GEM', or 'guaranteed'.
 * - Displays reasons, confidence, and missingData transparently.
 * - Includes a disclaimer that scores are heuristic indicators.
 */
import React from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Banner,
} from '@/components/ui';
import { calculateOpportunityScore, calculateRiskScore } from '@/lib/scoring';
import type { ScoreResult } from '@/lib/scoring';
import type { TokenData } from '@/lib/types';

export interface ScoreBreakdownProps {
  token: TokenData;
}

function ConfidenceBadge({ confidence }: { confidence: ScoreResult['confidence'] }) {
  const variant =
    confidence === 'high'
      ? 'positive'
      : confidence === 'medium'
      ? 'warning'
      : 'negative';
  return (
    <Badge variant={variant} size="sm">
      {confidence} confidence
    </Badge>
  );
}

function ScorePanel({
  title,
  result,
  scoreLabel,
}: {
  title: string;
  result: ScoreResult;
  scoreLabel: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-gh-text">{title}</span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-lg font-bold tabular-nums text-gh-text">
            {result.score}
            <span className="text-xs font-normal text-gh-muted">/100</span>
          </span>
          <ConfidenceBadge confidence={result.confidence} />
        </div>
      </div>

      <p className="text-xs text-gh-muted">{scoreLabel}</p>

      {result.reasons.length > 0 && (
        <ul className="space-y-1">
          {result.reasons.map((reason, i) => (
            <li key={i} className="flex items-start gap-2 text-xs text-gh-text">
              <span className="mt-0.5 text-gh-muted">+</span>
              {reason}
            </li>
          ))}
        </ul>
      )}

      {result.missingData.length > 0 && (
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-gh-subtle">
            Missing data
          </p>
          <div className="flex flex-wrap gap-1">
            {result.missingData.map((field) => (
              <Badge key={field} variant="neutral" size="sm">
                {field}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ScoreBreakdown({ token }: ScoreBreakdownProps) {
  const opportunityScore = calculateOpportunityScore(token);
  const riskScore = calculateRiskScore(token);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Score Breakdown</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Banner variant="info">
          Scores are heuristic indicators based on on-chain and market data. They are not
          investment advice. Higher opportunity scores do not indicate a recommendation to buy.
          Higher risk scores indicate more risk signals detected.
        </Banner>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <ScorePanel
            title="Opportunity Score"
            result={opportunityScore}
            scoreLabel="Higher = stronger volume, momentum, liquidity, and buy pressure signals."
          />
          <ScorePanel
            title="Risk Score"
            result={riskScore}
            scoreLabel="Higher = more risk signals detected (mint authority, holder concentration, etc.)."
          />
        </div>
      </CardContent>
    </Card>
  );
}
