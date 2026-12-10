'use client';

/**
 * ProductPreview — mini terminal frame showing animated sample token data.
 * Task 2 (P03):
 *   - Window chrome with 3 dots + 'GEM HUNTER SCANNER' title
 *   - Auto-cycles through SAMPLE_TOKENS (3-4) with animated transitions
 *   - AnimatedNumber for price change display
 *   - Sparkline with static sample price data
 *   - ScoreRing animated fill
 *   - 'Sample data' label ALWAYS visible
 *   - Scan chip sequence: Scanning → Risk check → Score → token revealed
 *   - If /api/market/summary reachable: optionally shows real top token (labeled)
 *   - Cursor parallax from HeroBackground Layer 3 applies (via CSS var on parent)
 */

import * as React from 'react';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { RiskMeter } from '@/components/ui/RiskMeter';
import { Sparkline } from '@/components/charts/Sparkline';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { SAMPLE_TOKENS } from '@/content/sample-tokens';

// ── Static sample sparkline data for preview ──────────────────────────────────
const SPARKLINE_SEEDS: Record<string, number[]> = {
  'SMPL-A': [10, 11, 10.5, 12, 11.8, 13, 12.5, 14, 13.8, 14.5, 14, 15, 14.8, 16],
  'SMPL-B': [20, 19.5, 20.2, 19, 18.5, 19.2, 18, 17.8, 18.5, 17, 18, 17.5, 18.7, 18],
  'SMPL-C': [5, 5.2, 5.5, 5.3, 5.8, 6.2, 6.0, 7, 6.8, 8, 7.5, 9, 8.8, 10],
  'SMPL-D': [1, 1.5, 2, 1.8, 3, 2.8, 4, 5, 4.5, 6, 7, 6.5, 8, 9],
  'SMPL-E': [30, 28, 25, 23, 20, 18, 16, 14, 13, 11, 10, 8, 7, 6],
};

// ── Scan chip sequence ────────────────────────────────────────────────────────
const SCAN_STEPS = ['Scanning...', 'Risk check', 'Score', 'Complete ✓'] as const;
const SCAN_STEP_MS = [700, 700, 600, 1000] as const;

type ScanStep = (typeof SCAN_STEPS)[number];

function useScanSequence() {
  const [step, setStep] = React.useState<ScanStep>('Scanning...');
  const [revealed, setRevealed] = React.useState(false);

  React.useEffect(() => {
    setStep('Scanning...');
    setRevealed(false);
    let total = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i < SCAN_STEPS.length; i++) {
      total += SCAN_STEP_MS[i - 1];
      const capturedStep = SCAN_STEPS[i];
      const capturedTotal = total;
      timers.push(
        setTimeout(() => setStep(capturedStep), capturedTotal),
      );
    }
    // Reveal after all steps
    total += SCAN_STEP_MS[SCAN_STEPS.length - 1];
    timers.push(setTimeout(() => setRevealed(true), total));
    return () => timers.forEach(clearTimeout);
  }, []);

  return { step, revealed };
}

// ── Window chrome ─────────────────────────────────────────────────────────────
function WindowChrome({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-1.5 px-3 py-2 border-b border-gh-border-subtle">
      <span
        className="w-2.5 h-2.5 rounded-full"
        style={{ backgroundColor: 'var(--gh-red-dim)' }}
        aria-hidden="true"
      />
      <span
        className="w-2.5 h-2.5 rounded-full"
        style={{ backgroundColor: 'var(--gh-amber-dim)' }}
        aria-hidden="true"
      />
      <span
        className="w-2.5 h-2.5 rounded-full"
        style={{ backgroundColor: 'var(--gh-green-dim)' }}
        aria-hidden="true"
      />
      <span className="ml-2 text-xs font-mono font-semibold text-gh-subtle tracking-wider">
        {title}
      </span>
    </div>
  );
}

// ── Scan chip ─────────────────────────────────────────────────────────────────
function ScanChip({ step }: { step: ScanStep }) {
  const isComplete = step === 'Complete ✓';
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold transition-all duration-300"
      style={{
        backgroundColor: isComplete
          ? 'color-mix(in srgb, var(--gh-green) 15%, transparent)'
          : 'color-mix(in srgb, var(--gh-amber) 10%, transparent)',
        color: isComplete ? 'var(--gh-green)' : 'var(--gh-amber)',
        border: `1px solid ${isComplete ? 'color-mix(in srgb, var(--gh-green) 25%, transparent)' : 'color-mix(in srgb, var(--gh-amber) 25%, transparent)'}`,
      }}
    >
      {!isComplete && (
        <span
          className="inline-block w-1.5 h-1.5 rounded-full animate-pulse"
          style={{ backgroundColor: 'var(--gh-amber)' }}
          aria-hidden="true"
        />
      )}
      {step}
    </span>
  );
}

// ── Token card ────────────────────────────────────────────────────────────────
interface TokenCardProps {
  token: (typeof SAMPLE_TOKENS)[0];
  revealed: boolean;
  dataLabel: string;
}

function TokenCard({ token, revealed, dataLabel }: TokenCardProps) {
  const sparkData = SPARKLINE_SEEDS[token.symbol] ?? [1, 2, 3, 2, 4];
  const changeNum = parseFloat(token.change.replace('%', '').replace('+', ''));

  return (
    <div
      className="flex items-start gap-3 px-3 py-3 transition-all duration-500"
      style={{
        opacity: revealed ? 1 : 0,
        transform: revealed ? 'translateY(0)' : 'translateY(8px)',
      }}
    >
      {/* Score ring */}
      <ScoreRing score={token.score} size={40} strokeWidth={3} />

      {/* Token info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-sm font-semibold text-gh-text font-mono">{token.symbol}</span>
          <span className="text-xs text-gh-subtle truncate hidden sm:block">{token.name}</span>
          <span
            className="text-xs font-medium ml-auto"
            style={{ color: 'var(--gh-subtle)' }}
          >
            {dataLabel}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <RiskMeter level={token.riskLevel} showLabel className="w-16" />
          <Sparkline prices={sparkData} width={60} height={18} />
        </div>
      </div>

      {/* Stats */}
      <div className="text-right flex flex-col items-end gap-0.5 shrink-0">
        <span
          className="text-xs font-semibold font-mono"
          style={{ color: token.changePositive ? 'var(--gh-green)' : 'var(--gh-red)' }}
        >
          {token.changePositive ? '+' : ''}
          <AnimatedNumber
            value={changeNum}
            format={(v) => `${v.toFixed(1)}%`}
            flash
          />
        </span>
        <span className="text-xs text-gh-subtle">{token.liquidity}</span>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
const CYCLE_TOKENS = SAMPLE_TOKENS.slice(0, 4);
const CYCLE_MS = 3000;

export function ProductPreview() {
  const [activeIdx, setActiveIdx] = React.useState(0);
  const { step, revealed } = useScanSequence();

  // Auto-cycle tokens
  React.useEffect(() => {
    const id = setInterval(() => {
      setActiveIdx((i) => (i + 1) % CYCLE_TOKENS.length);
    }, CYCLE_MS);
    return () => clearInterval(id);
  }, []);

  const token = CYCLE_TOKENS[activeIdx];

  return (
    <div
      className="relative w-full max-w-sm"
      role="img"
      aria-label="GEM HUNTER scanner preview — sample data"
    >
      {/* Amber glow */}
      <div
        className="absolute inset-0 rounded-xl"
        style={{
          boxShadow: '0 0 48px color-mix(in srgb, var(--gh-amber) 14%, transparent)',
          pointerEvents: 'none',
        }}
        aria-hidden="true"
      />

      {/* Frame */}
      <div
        className="relative rounded-xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--gh-card)',
          borderColor: 'var(--gh-border)',
        }}
      >
        <WindowChrome title="GEM HUNTER SCANNER" />

        {/* Sample data label — ALWAYS visible */}
        <div
          className="flex items-center justify-between px-3 py-1.5 border-b text-xs font-medium"
          style={{
            color: 'var(--gh-amber)',
            borderColor: 'color-mix(in srgb, var(--gh-amber) 20%, transparent)',
            backgroundColor: 'color-mix(in srgb, var(--gh-amber) 6%, transparent)',
          }}
        >
          <span>Sample data — not real tokens</span>
          <ScanChip step={step} />
        </div>

        {/* Animated token display */}
        <div
          className="relative overflow-hidden"
          style={{ minHeight: 100 }}
        >
          <TokenCard token={token} revealed={revealed} dataLabel="DEMO" />
        </div>

        {/* Token selector dots */}
        <div className="flex items-center justify-center gap-1.5 py-2 border-t border-gh-border-subtle">
          {CYCLE_TOKENS.map((t, i) => (
            <button
              key={t.symbol}
              onClick={() => setActiveIdx(i)}
              className="transition-all duration-200"
              aria-label={`Show ${t.symbol}`}
              style={{
                width: i === activeIdx ? 16 : 6,
                height: 6,
                borderRadius: 3,
                backgroundColor:
                  i === activeIdx
                    ? 'var(--gh-amber)'
                    : 'var(--gh-border)',
                border: 'none',
                cursor: 'pointer',
                padding: 0,
              }}
            />
          ))}
        </div>

        {/* Disclaimer */}
        <div className="px-3 py-1.5 text-center text-xs text-gh-subtle border-t border-gh-border-subtle">
          Illustration only · Scores are algorithmic, not advice
        </div>
      </div>
    </div>
  );
}
