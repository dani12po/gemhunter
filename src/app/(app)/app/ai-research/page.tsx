'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import {
  PageHeader,
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CopyButton,
  ErrorState,
  Input,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { TrialGate } from '@/components/entitlements/TrialGate';
import { AI_CONTENT as C, type AiMode, type AiQuotaUiState } from '@/content/ai';
import { resolveAiQuotaUiState } from '@/content/ai';
import type { AiResponse } from '@/lib/ai/types';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EVM_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

function isValidAddress(address: string): boolean {
  return SOLANA_ADDRESS_RE.test(address) || EVM_ADDRESS_RE.test(address);
}

function formatEvidenceValue(value: unknown): string {
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : value.toFixed(6);
  }
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

/** Split response text into displayable key points (sentences). */
function toKeyPoints(text: string): string[] {
  return text
    .split(/(?<=\.)\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3 && !s.startsWith('Deterministic analysis') && !s.startsWith('AI-generated'))
    .slice(0, 8);
}

interface AnalyzeOutcome {
  response: AiResponse | null;
  quotaState: AiQuotaUiState;
  error: string | null;
}

async function callAnalyze(
  type: 'token' | 'score',
  tokenAddress: string,
): Promise<AnalyzeOutcome> {
  const res = await fetch('/api/ai/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, tokenAddress }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    resetAt?: number;
    remaining?: number;
    quotaRemaining?: number;
  } & Partial<AiResponse>;

  if (res.status === 429) {
    return {
      response: null,
      quotaState: resolveAiQuotaUiState(429, data),
      error: null,
    };
  }

  if (!res.ok) {
    return {
      response: null,
      quotaState: { kind: 'idle' },
      error: data.error ?? `Request failed with status ${res.status}`,
    };
  }

  return {
    response: (data as AiResponse) ?? null,
    quotaState: resolveAiQuotaUiState(res.status, data),
    error: null,
  };
}

function ResultView({ response, label }: { response: AiResponse; label?: string }) {
  const keyPoints = useMemo(() => toKeyPoints(response.text), [response.text]);
  const marketEvidence = response.evidences.find((e) => e.source === 'dexscreener');
  const riskFlags = marketEvidence
    ? Object.entries(marketEvidence.data)
        .filter(([k]) => ['redFlags', 'riskScore'].includes(k))
        .map(([, v]) => formatEvidenceValue(v))
    : [];

  const isServerAi = response.isModelGenerated;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{label ? `${label} · ${C.resultSummary}` : C.resultSummary}</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={response.confidence === 'high' ? 'positive' : 'info'} size="sm">
            {response.confidence} confidence
          </Badge>
          <Badge
            variant={isServerAi ? 'info' : 'warning'}
            dot={isServerAi}
            size="sm"
            title={isServerAi ? C.modeServerExplanation : C.modeOfflineExplanation}
          >
            {isServerAi ? C.modeServer : 'Deterministic fallback — not AI-generated'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Key points with Stagger */}
        <section aria-label={C.resultKeyPoints}>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-gh-muted">
            {C.resultKeyPoints}
          </div>
          <Stagger as="ul" className="list-inside list-disc space-y-1 text-sm text-gh-text">
            {keyPoints.map((p, i) => (
              <StaggerItem key={i} as="li">{p}</StaggerItem>
            ))}
          </Stagger>
        </section>

        {/* Risks */}
        <section aria-label={C.resultRisks}>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-gh-muted">
            {C.resultRisks}
          </div>
          <ul className="space-y-1">
            {response.warnings.map((w, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gh-text">
                <AlertTriangle size={14} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                <span>{w}</span>
              </li>
            ))}
            {riskFlags.map((f, i) => (
              <li key={`flag-${i}`} className="flex items-start gap-2 text-sm text-gh-text">
                <AlertTriangle size={14} className="mt-0.5 shrink-0 text-negative" aria-hidden />
                <span>{f}</span>
              </li>
            ))}
            {response.warnings.length === 0 && riskFlags.length === 0 && (
              <li className="text-sm text-gh-muted">—</li>
            )}
          </ul>
        </section>

        {/* Evidence with Stagger */}
        <section aria-label={C.resultEvidence}>
          <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-gh-muted">
            {C.resultEvidence}
          </div>
          <div className="overflow-x-auto rounded-md border border-gh-border-subtle">
            <table className="w-full text-xs">
              <tbody>
                <Stagger as="tbody">
                  {response.evidences.map((ev, i) =>
                    Object.entries(ev.data).map(([k, v]) => (
                      <StaggerItem
                        key={`${i}-${k}`}
                        as="tr"
                        className="border-b border-gh-border-subtle last:border-0"
                      >
                        <td className="px-3 py-1.5 text-gh-muted">{k}</td>
                        <td className="px-3 py-1.5 font-mono tabular-nums text-gh-text">
                          {formatEvidenceValue(v)}
                        </td>
                      </StaggerItem>
                    )),
                  )}
                </Stagger>
              </tbody>
            </table>
          </div>
        </section>

        <p className="text-xs italic text-gh-muted">{C.disclaimer}</p>
      </CardContent>
    </Card>
  );
}

function AiResearchInner() {
  const searchParams = useSearchParams();
  const [tokenAddress, setTokenAddress] = useState('');
  const [compareAddress, setCompareAddress] = useState('');
  const [mode, setMode] = useState<AiMode>('summary');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [primary, setPrimary] = useState<AiResponse | null>(null);
  const [secondary, setSecondary] = useState<AiResponse | null>(null);
  const [quotaState, setQuotaState] = useState<AiQuotaUiState>({ kind: 'idle' });
  const [serverAvailable, setServerAvailable] = useState<boolean | null>(null);

  // ?mint= from the scanner
  useEffect(() => {
    const mint = searchParams.get('mint');
    if (mint && isValidAddress(mint)) setTokenAddress(mint);
  }, [searchParams]);

  // Inference health — determines the ModeBadge
  useEffect(() => {
    fetch('/api/ai/inference')
      .then((r) => r.json())
      .then((d: { available?: boolean }) => setServerAvailable(Boolean(d.available)))
      .catch(() => setServerAvailable(false));
  }, []);

  const analyze = useCallback(async () => {
    const address = tokenAddress.trim();
    if (!isValidAddress(address)) return;

    setLoading(true);
    setError(null);
    setPrimary(null);
    setSecondary(null);

    try {
      const type = mode === 'score' ? 'score' : 'token';
      const outcome = await callAnalyze(type, address);
      setQuotaState(outcome.quotaState);
      setPrimary(outcome.response);
      if (outcome.error) setError(outcome.error);

      if (mode === 'compare' && isValidAddress(compareAddress.trim())) {
        const second = await callAnalyze('token', compareAddress.trim());
        setSecondary(second.response);
        if (second.error && !outcome.error) setError(second.error);
      }
    } catch {
      setError(C.errorNetwork);
    } finally {
      setLoading(false);
    }
  }, [tokenAddress, compareAddress, mode]);

  const canAnalyze = isValidAddress(tokenAddress.trim()) && !loading;
  const needsCompare = mode === 'compare';

  const resultText = useMemo(() => {
    const parts: string[] = [];
    if (primary) parts.push(primary.text);
    if (secondary) parts.push(`\n---\n${secondary.text}`);
    return parts.join('\n');
  }, [primary, secondary]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title={C.pageTitle}
        subtitle={C.pageSubtitle}
        actions={
          <Badge variant="warning" size="sm">
            {C.experimentalLabel}
          </Badge>
        }
      />

      {/* Mode explanation */}
      <Banner variant="info">
        <p className="text-sm">
          {serverAvailable === null
            ? 'Checking inference mode…'
            : serverAvailable
              ? C.modeServerExplanation
              : C.modeOfflineExplanation}
        </p>
      </Banner>

      {/* Input panel */}
      <Card>
        <CardHeader>
          <CardTitle>{C.inputLabel}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs
            value={mode}
            onValueChange={(v) => setMode(v as AiMode)}
          >
            <TabsList aria-label="Analysis mode">
              <TabsTrigger value="summary">{C.modeSummary}</TabsTrigger>
              <TabsTrigger value="risk">{C.modeRisk}</TabsTrigger>
              <TabsTrigger value="score">{C.modeScore}</TabsTrigger>
              <TabsTrigger value="compare">{C.modeCompare}</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="space-y-2">
            <Input
              value={tokenAddress}
              onChange={(e) => setTokenAddress(e.target.value)}
              placeholder={C.inputPlaceholder}
              className="font-mono"
              aria-label={C.inputLabel}
            />
            <p className="text-xs text-gh-muted">{C.inputHelper}</p>
            {needsCompare && (
              <Input
                value={compareAddress}
                onChange={(e) => setCompareAddress(e.target.value)}
                placeholder={C.inputPlaceholder}
                className="font-mono"
                aria-label={C.compareLabel}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" disabled={!canAnalyze} loading={loading} onClick={analyze}>
              {loading ? C.analyzing : C.analyzeButton}
            </Button>
            {quotaState.kind === 'active' && (
              <span className="text-xs text-gh-muted">
                {C.quotaRemaining(quotaState.remaining)}
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Quota exceeded banner */}
      {quotaState.kind === 'exceeded' && (
        <Banner variant="warning" role="status">
          <div>
            <p className="text-sm font-medium">{C.quotaExceededTitle}</p>
            <p className="text-xs text-gh-muted">
              {C.quotaResetAt(
                quotaState.resetAt
                  ? new Date(quotaState.resetAt).toLocaleTimeString()
                  : '00:00',
              )}
            </p>
          </div>
        </Banner>
      )}

      {error && <ErrorState message={error} onRetry={analyze} />}

      {/* Results */}
      <div aria-live="polite" className="space-y-6">
        {loading && (
          <Card>
            <CardContent className="space-y-3">
              <Skeleton variant="line" />
              <Skeleton variant="line" width="80%" />
              <Skeleton variant="line" width="60%" />
            </CardContent>
          </Card>
        )}

        {!loading && primary && (
          <TrialGate feature="ai.deep_research" resourceKey={tokenAddress.trim()}>
            <>
              {mode === 'compare' ? (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <ResultView response={primary} label="A" />
                  {secondary && <ResultView response={secondary} label="B" />}
                </div>
              ) : (
                <ResultView response={primary} />
              )}
              <div className="flex justify-end">
                <CopyButton value={resultText} label={C.copyResult} copiedLabel={C.copied} />
              </div>
            </>
          </TrialGate>
        )}

        {!loading && !primary && !error && quotaState.kind !== 'exceeded' && (
          <p className="text-sm text-gh-muted">{C.errorNoData}</p>
        )}
      </div>
    </div>
  );
}

export default function AiResearchPage() {
  return (
    <Suspense fallback={<Skeleton variant="rect" className="h-40 w-full" />}>
      <AiResearchInner />
    </Suspense>
  );
}
