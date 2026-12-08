import * as React from 'react';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { RiskMeter } from '@/components/ui/RiskMeter';
import { SAMPLE_TOKENS } from '@/content/sample-tokens';

/** Window chrome dots */
function WindowChrome() {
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
      <span className="ml-auto text-xs text-gh-subtle">Scanner — Sample data</span>
    </div>
  );
}

function TokenRow({ token }: { token: (typeof SAMPLE_TOKENS)[0] }) {
  return (
    <div className="flex items-center gap-3 px-3 py-2.5 hover:bg-gh-card-hover transition-colors rounded-sm">
      {/* Score ring */}
      <ScoreRing score={token.score} size={36} strokeWidth={3} />

      {/* Token info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gh-text font-mono">{token.symbol}</span>
          <span className="text-xs text-gh-subtle truncate hidden sm:block">{token.name}</span>
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <RiskMeter level={token.riskLevel} showLabel className="w-16" />
        </div>
      </div>

      {/* Stats */}
      <div className="text-right flex flex-col items-end gap-0.5">
        <span
          className="text-xs font-semibold font-mono"
          style={{ color: token.changePositive ? 'var(--gh-green)' : 'var(--gh-red)' }}
        >
          {token.change}
        </span>
        <span className="text-xs text-gh-subtle">{token.liquidity}</span>
      </div>
    </div>
  );
}

export function ProductPreview() {
  return (
    <div
      className="relative w-full max-w-sm"
      role="img"
      aria-label="Scanner product preview with sample data"
    >
      {/* Amber glow behind the frame */}
      <div
        className="absolute inset-0 rounded-xl"
        style={{
          boxShadow: '0 0 40px color-mix(in srgb, var(--gh-amber) 12%, transparent)',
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
        <WindowChrome />

        {/* Sample data label */}
        <div
          className="px-3 py-1.5 text-center text-xs font-medium border-b"
          style={{
            color: 'var(--gh-amber)',
            borderColor: 'color-mix(in srgb, var(--gh-amber) 20%, transparent)',
            backgroundColor: 'color-mix(in srgb, var(--gh-amber) 8%, transparent)',
          }}
        >
          Sample data — not real tokens
        </div>

        {/* Table header */}
        <div className="flex items-center gap-3 px-3 py-1.5 border-b border-gh-border-subtle">
          <span className="text-xs text-gh-subtle w-9">Score</span>
          <span className="flex-1 text-xs text-gh-subtle">Token</span>
          <span className="text-xs text-gh-subtle">24h / Liq</span>
        </div>

        {/* Token rows */}
        <div className="divide-y divide-gh-border-subtle/50">
          {SAMPLE_TOKENS.map((token) => (
            <TokenRow key={token.symbol} token={token} />
          ))}
        </div>
      </div>
    </div>
  );
}
