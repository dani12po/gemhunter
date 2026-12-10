'use client';

/**
 * TerminalShowcase — "What the terminal shows" section.
 * P03 Task 4: 4 animated mini-panels between HowItWorks and RiskTransparency.
 *   1. Price & liquidity (Sparkline with sample data)
 *   2. Holder distribution (SVG bar chart, sample data, labelled DEMO)
 *   3. Risk evidence (mini ScoreRing + 2 risk flag rows, sample data)
 *   4. Watch panel (3 token rows with animated prices, DEMO label)
 * Each panel: HoverLift. Entrance: Stagger/StaggerItem.
 */

import * as React from 'react';
import { Sparkline } from '@/components/charts/Sparkline';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { Stagger, StaggerItem, HoverLift } from '@/components/motion';

// ── Sample data (never presented as live) ─────────────────────────────────────

const SAMPLE_PRICES = [22, 24, 23, 26, 25, 28, 30, 27, 32, 31, 35, 33, 38, 36, 40];

const HOLDER_BARS = [
  { label: 'Top 1', pct: 18 },
  { label: '2–5', pct: 24 },
  { label: '6–10', pct: 15 },
  { label: '11–20', pct: 12 },
  { label: 'Others', pct: 31 },
];

const RISK_FLAGS = [
  { label: 'Mint authority', value: 'Disabled', safe: true },
  { label: 'Freeze authority', value: 'Disabled', safe: true },
  { label: 'Top-10 concentration', value: '57%', safe: false },
  { label: 'Liquidity age', value: '3 days', safe: true },
];

const WATCH_TOKENS = [
  { symbol: 'SMPL-A', price: 14.52, change: 4.2, up: true },
  { symbol: 'SMPL-C', price: 0.0088, change: 11.8, up: true },
  { symbol: 'SMPL-B', price: 0.312, change: -1.3, up: false },
];

// ── Panels ────────────────────────────────────────────────────────────────────

function DemoLabel() {
  return (
    <span
      className="text-xs font-semibold px-1.5 py-0.5 rounded"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--gh-amber) 12%, transparent)',
        color: 'var(--gh-amber)',
      }}
    >
      DEMO
    </span>
  );
}

function PanelHeader({ title }: { title: string }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <span className="text-xs font-semibold text-gh-muted uppercase tracking-wider">{title}</span>
      <DemoLabel />
    </div>
  );
}

function PriceLiquidityPanel() {
  return (
    <div
      className="rounded-lg border p-4"
      style={{ backgroundColor: 'var(--gh-card)', borderColor: 'var(--gh-border-subtle)' }}
    >
      <PanelHeader title="Price & liquidity" />
      <div className="flex items-end gap-4">
        <div>
          <p className="text-2xl font-bold font-mono text-gh-text">$0.0314</p>
          <p className="text-xs text-gh-subtle mt-0.5">Liq: $12.4K · Age: 2d</p>
        </div>
        <Sparkline prices={SAMPLE_PRICES} width={100} height={36} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div>
          <span className="text-gh-subtle">24h vol</span>
          <p className="text-gh-text font-mono">$84.2K</p>
        </div>
        <div>
          <span className="text-gh-subtle">Mcap</span>
          <p className="text-gh-text font-mono">$314K</p>
        </div>
      </div>
    </div>
  );
}

function HolderDistributionPanel() {
  return (
    <div
      className="rounded-lg border p-4"
      style={{ backgroundColor: 'var(--gh-card)', borderColor: 'var(--gh-border-subtle)' }}
    >
      <PanelHeader title="Holder distribution" />
      <div className="space-y-1.5">
        {HOLDER_BARS.map((bar) => (
          <div key={bar.label} className="flex items-center gap-2 text-xs">
            <span className="w-10 text-gh-subtle shrink-0">{bar.label}</span>
            <div
              className="relative flex-1 h-3 rounded-sm overflow-hidden"
              style={{ backgroundColor: 'var(--gh-raised)' }}
            >
              <div
                className="absolute left-0 top-0 h-full rounded-sm"
                style={{
                  width: `${bar.pct}%`,
                  backgroundColor:
                    bar.pct > 20
                      ? 'var(--gh-amber)'
                      : 'var(--gh-green)',
                  opacity: 0.75,
                }}
              />
            </div>
            <span className="w-7 text-right text-gh-muted">{bar.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function RiskEvidencePanel() {
  return (
    <div
      className="rounded-lg border p-4"
      style={{ backgroundColor: 'var(--gh-card)', borderColor: 'var(--gh-border-subtle)' }}
    >
      <PanelHeader title="Risk evidence" />
      <div className="flex items-start gap-3">
        <ScoreRing score={72} size={44} strokeWidth={3} />
        <div className="flex-1 space-y-1.5 text-xs">
          {RISK_FLAGS.map((flag) => (
            <div key={flag.label} className="flex justify-between items-center">
              <span className="text-gh-subtle">{flag.label}</span>
              <span
                style={{
                  color: flag.safe ? 'var(--gh-green)' : 'var(--gh-amber)',
                  fontWeight: 600,
                }}
              >
                {flag.value} {flag.safe ? '✓' : '⚠'}
              </span>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-gh-subtle mt-2">
        Scores are estimates, not recommendations.
      </p>
    </div>
  );
}

function WatchPanelRow({
  symbol,
  price,
  change,
  up,
}: {
  symbol: string;
  price: number;
  change: number;
  up: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-gh-border-subtle last:border-b-0">
      <span className="text-xs font-mono font-semibold text-gh-text">{symbol}</span>
      <span className="text-xs font-mono text-gh-muted">
        ${price < 0.01 ? price.toFixed(6) : price.toFixed(4)}
      </span>
      <span
        className="text-xs font-mono font-semibold"
        style={{ color: up ? 'var(--gh-green)' : 'var(--gh-red)' }}
      >
        {up ? '+' : ''}
        <AnimatedNumber value={change} format={(v) => `${v.toFixed(1)}%`} flash />
      </span>
    </div>
  );
}

function WatchPanel() {
  return (
    <div
      className="rounded-lg border p-4"
      style={{ backgroundColor: 'var(--gh-card)', borderColor: 'var(--gh-border-subtle)' }}
    >
      <PanelHeader title="Watch panel" />
      <div>
        {WATCH_TOKENS.map((t) => (
          <WatchPanelRow key={t.symbol} {...t} />
        ))}
      </div>
      <p className="text-xs text-gh-subtle mt-2">Auto-refreshes while tab is open.</p>
    </div>
  );
}

// ── Section ────────────────────────────────────────────────────────────────────

export function TerminalShowcase() {
  return (
    <section
      aria-labelledby="terminal-showcase-heading"
      className="py-16 md:py-20 border-t border-gh-border-subtle"
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6">
        <div className="mb-10 text-center">
          <h2
            id="terminal-showcase-heading"
            className="text-2xl md:text-3xl font-bold text-gh-text mb-3"
          >
            What the terminal shows
          </h2>
          <p className="text-gh-muted text-base max-w-xl mx-auto">
            Illustrated with sample data. All numbers below are fictional.
          </p>
        </div>

        <Stagger className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <StaggerItem>
            <HoverLift glow="amber">
              <PriceLiquidityPanel />
            </HoverLift>
          </StaggerItem>
          <StaggerItem>
            <HoverLift glow="amber">
              <HolderDistributionPanel />
            </HoverLift>
          </StaggerItem>
          <StaggerItem>
            <HoverLift glow="green">
              <RiskEvidencePanel />
            </HoverLift>
          </StaggerItem>
          <StaggerItem>
            <HoverLift glow="amber">
              <WatchPanel />
            </HoverLift>
          </StaggerItem>
        </Stagger>
      </div>
    </section>
  );
}
