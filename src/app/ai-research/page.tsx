'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { GemButton, ErrorState, Skeleton } from '@/components/ui';
import type { AiResponse, AiCapabilities } from '@/lib/ai/types';

function formatTimestamp(ts: number): string {
  return new Date(ts).toLocaleString();
}

function ConfidenceBadge({ confidence }: { confidence: AiResponse['confidence'] }) {
  const styles: Record<string, React.CSSProperties> = {
    high: {
      background: 'var(--gem-green)',
      color: '#fff',
      padding: '2px 8px',
      borderRadius: 4,
      fontSize: 11,
      fontWeight: 700,
    },
    medium: {
      background: 'var(--gem-amber)',
      color: '#000',
      padding: '2px 8px',
      borderRadius: 4,
      fontSize: 11,
      fontWeight: 700,
    },
    low: {
      background: 'var(--gem-red)',
      color: '#fff',
      padding: '2px 8px',
      borderRadius: 4,
      fontSize: 11,
      fontWeight: 700,
    },
  };
  return <span style={styles[confidence]}>{confidence.toUpperCase()}</span>;
}

function ModelBadge({
  isModelGenerated,
  modelId,
}: {
  isModelGenerated: boolean;
  modelId?: string;
}) {
  const style: React.CSSProperties = {
    background: isModelGenerated ? 'var(--gem-blue)' : 'var(--gem-card-hover)',
    color: '#e8e8e8',
    padding: '2px 8px',
    borderRadius: 4,
    fontSize: 11,
    fontWeight: 700,
  };
  return (
    <span style={style}>
      {isModelGenerated ? `AI Model${modelId ? ` · ${modelId}` : ''}` : 'Deterministic Analysis'}
    </span>
  );
}

function ModeBadge({ mode }: { mode: 'server' | 'local' | 'offline' }) {
  const styles: Record<string, React.CSSProperties> = {
    server: {
      background: 'var(--gem-green-dim)',
      color: '#fff',
      padding: '2px 8px',
      borderRadius: 4,
      fontSize: 11,
      fontWeight: 700,
    },
    local: {
      background: 'var(--gem-blue)',
      color: '#fff',
      padding: '2px 8px',
      borderRadius: 4,
      fontSize: 11,
      fontWeight: 700,
    },
    offline: {
      background: 'var(--gem-amber-dim)',
      color: '#fff',
      padding: '2px 8px',
      borderRadius: 4,
      fontSize: 11,
      fontWeight: 700,
    },
  };
  return <span style={styles[mode]}>{mode.toUpperCase()}</span>;
}

type AnalysisType = 'token' | 'wallet' | 'score';

export default function AiResearchPage() {
  const [tokenAddress, setTokenAddress] = useState('');
  const [analysisType, setAnalysisType] = useState<AnalysisType>('token');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<AiResponse | null>(null);
  const [capabilities, setCapabilities] = useState<AiCapabilities | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);

  // Load inference mode on mount
  useEffect(() => {
    fetch('/api/ai/inference')
      .then((r) => r.json())
      .then((data: { available?: boolean; modelId?: string }) => {
        setCapabilities({
          mode: data.available ? 'server' : 'offline',
          modelId: data.modelId ?? null,
          maxContextTokens: data.available ? 4096 : 0,
          status: data.available ? 'ready' : 'unavailable',
        });
      })
      .catch(() => {
        setCapabilities({
          mode: 'offline',
          modelId: null,
          maxContextTokens: 0,
          status: 'unavailable',
        });
      });
  }, []);

  const analyze = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: analysisType,
          tokenAddress: tokenAddress.trim() || undefined,
        }),
      });

      if (res.status === 429) {
        const data = (await res.json()) as { resetAt?: number };
        const resetDate = data.resetAt
          ? new Date(data.resetAt).toLocaleTimeString()
          : 'midnight UTC';
        setError(`Daily quota exceeded. Quota resets at ${resetDate}.`);
        setRemaining(0);
        return;
      }

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? `Request failed with status ${res.status}`);
        return;
      }

      const aiResponse = (await res.json()) as AiResponse;
      setResponse(aiResponse);
      // Remaining quota may come from a future response header; approximate locally
      setRemaining((r) => (r !== null && r > 0 ? r - 1 : null));
    } catch {
      setError('Network error — could not reach the analysis API.');
    } finally {
      setLoading(false);
    }
  }, [tokenAddress, analysisType]);

  const isAnalyzeDisabled = loading || (analysisType === 'token' && tokenAddress.trim() === '');

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--gem-bg)',
        color: 'var(--gem-text)',
        fontFamily: "'Trebuchet MS', Verdana, Geneva, sans-serif",
        fontSize: 13,
      }}
    >
      {/* Header */}
      <div
        style={{
          borderBottom: '1px solid var(--gem-border)',
          padding: '16px 24px',
          background: 'var(--gem-surface)',
        }}
      >
        <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>AI Research</h1>
        <p style={{ color: 'var(--gem-muted)', fontSize: 12 }}>
          Evidence-based token analysis — not financial advice
        </p>
      </div>

      <div style={{ maxWidth: 800, margin: '0 auto', padding: 24 }}>
        {/* Input Card */}
        <div
          style={{
            background: 'var(--gem-card)',
            border: '1px solid var(--gem-border)',
            borderRadius: 6,
            padding: 16,
            marginBottom: 20,
          }}
        >
          <div style={{ marginBottom: 12 }}>
            <label
              style={{
                display: 'block',
                marginBottom: 6,
                color: 'var(--gem-muted)',
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: 1,
              }}
            >
              Analysis Type
            </label>
            <select
              value={analysisType}
              onChange={(e) => setAnalysisType(e.target.value as AnalysisType)}
              style={{
                background: 'var(--gem-bg)',
                color: 'var(--gem-text)',
                border: '1px solid var(--gem-border)',
                borderRadius: 4,
                padding: '4px 8px',
                fontSize: 12,
                width: '100%',
                maxWidth: 220,
              }}
            >
              <option value="token">Token Analysis</option>
              <option value="wallet">Wallet Summary</option>
              <option value="score">Score Explanation</option>
            </select>
          </div>

          {(analysisType === 'token' || analysisType === 'wallet') && (
            <div style={{ marginBottom: 12 }}>
              <label
                style={{
                  display: 'block',
                  marginBottom: 6,
                  color: 'var(--gem-muted)',
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: 1,
                }}
              >
                {analysisType === 'token' ? 'Token Address' : 'Wallet Address'}
              </label>
              <input
                type="text"
                value={tokenAddress}
                onChange={(e) => setTokenAddress(e.target.value)}
                placeholder={
                  analysisType === 'token'
                    ? 'e.g. So11111111111111111111111111111111111111112'
                    : 'e.g. 7xK...abc'
                }
                style={{
                  background: 'var(--gem-bg)',
                  color: 'var(--gem-text)',
                  border: '1px solid var(--gem-border)',
                  borderRadius: 4,
                  padding: '6px 10px',
                  fontSize: 12,
                  width: '100%',
                  fontFamily: 'monospace',
                }}
              />
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <GemButton variant="accent" disabled={isAnalyzeDisabled} onClick={analyze}>
              {loading ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span
                    style={{
                      display: 'inline-block',
                      width: 12,
                      height: 12,
                      border: '2px solid #fff',
                      borderTopColor: 'transparent',
                      borderRadius: '50%',
                      animation: 'spin 0.8s linear infinite',
                    }}
                  />
                  Analyzing…
                </span>
              ) : (
                'Analyze'
              )}
            </GemButton>

            {remaining !== null && (
              <span style={{ color: 'var(--gem-muted)', fontSize: 11 }}>
                {remaining} {remaining === 1 ? 'query' : 'queries'} remaining today
              </span>
            )}
          </div>
        </div>

        {/* Error state */}
        {error && <ErrorState message={error} onRetry={analyze} className="mb-4" />}

        {/* Loading skeleton */}
        {loading && !response && (
          <div
            style={{
              background: 'var(--gem-card)',
              border: '1px solid var(--gem-border)',
              borderRadius: 6,
              padding: 16,
              marginBottom: 20,
            }}
          >
            <Skeleton variant="line" className="mb-3" />
            <Skeleton variant="line" width="80%" className="mb-3" />
            <Skeleton variant="line" width="60%" />
          </div>
        )}

        {/* Response area */}
        {response && !loading && (
          <div
            style={{
              background: 'var(--gem-card)',
              border: '1px solid var(--gem-border)',
              borderRadius: 6,
              padding: 16,
            }}
          >
            {/* Badges */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
              <ConfidenceBadge confidence={response.confidence} />
              <ModelBadge isModelGenerated={response.isModelGenerated} modelId={response.modelId} />
            </div>

            {/* Analysis text */}
            <div
              style={{
                whiteSpace: 'pre-wrap',
                lineHeight: 1.7,
                fontSize: 13,
                marginBottom: 16,
                padding: '12px 14px',
                background: 'var(--gem-surface)',
                borderRadius: 4,
                border: '1px solid var(--gem-border-subtle)',
              }}
            >
              {response.text}
            </div>

            {/* Evidence list */}
            {response.evidences.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div
                  style={{
                    color: 'var(--gem-muted)',
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                    marginBottom: 6,
                  }}
                >
                  Evidence Sources
                </div>
                {response.evidences.map((ev, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 11,
                      color: 'var(--gem-muted)',
                      padding: '4px 0',
                      borderBottom:
                        i < response.evidences.length - 1
                          ? '1px solid var(--gem-border-subtle)'
                          : 'none',
                    }}
                  >
                    <span>{ev.source}</span>
                    <span>{formatTimestamp(ev.observedAt)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Warnings */}
            {response.warnings.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                {response.warnings.map((w, i) => (
                  <div key={i} style={{ fontSize: 11, color: 'var(--gem-amber)' }}>
                    ⚠ {w}
                  </div>
                ))}
              </div>
            )}

            {/* Disclaimer */}
            <div
              style={{
                fontStyle: 'italic',
                color: 'var(--gem-muted)',
                fontSize: 11,
                padding: '8px 12px',
                background: 'var(--gem-bg)',
                borderRadius: 4,
                borderLeft: '3px solid var(--gem-border)',
              }}
            >
              AI-generated analysis — not financial advice. This is not investment advice.
            </div>
          </div>
        )}

        {/* Status bar */}
        <div
          style={{
            marginTop: 20,
            padding: '10px 14px',
            background: 'var(--gem-surface)',
            border: '1px solid var(--gem-border-subtle)',
            borderRadius: 4,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            fontSize: 11,
            color: 'var(--gem-muted)',
          }}
        >
          <span>Inference mode:</span>
          {capabilities ? (
            <>
              <ModeBadge mode={capabilities.mode} />
              <span>·</span>
              <span>Model: {capabilities.modelId ?? 'No model configured'}</span>
            </>
          ) : (
            <Skeleton variant="line" width="120px" height="16px" />
          )}
        </div>
      </div>
    </div>
  );
}
