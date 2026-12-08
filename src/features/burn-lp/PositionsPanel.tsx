'use client';

/**
 * LP positions list for the Burn LP page (T5).
 */

import { Button } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import type { LiquidityPosition } from './types';

export interface PositionsPanelProps {
  connected: boolean;
  isScanning: boolean;
  positions: LiquidityPosition[];
  selectedMint: string | null;
  statusMsg: string;
  onSelect: (position: LiquidityPosition) => void;
  onScan: () => void;
}

export function PositionsPanel({
  connected,
  isScanning,
  positions,
  selectedMint,
  statusMsg,
  onSelect,
  onScan,
}: PositionsPanelProps) {
  return (
    <div className="rounded-xl border border-gh-border-subtle bg-gh-card p-5">
      <div className="mb-4 flex items-start justify-between">
        <h2 className="m-0 text-sm font-bold text-accent">LP Positions</h2>
        <Button
          onClick={onScan}
          disabled={isScanning || !connected}
          size="sm"
          variant="secondary"
          aria-label="Scan liquidity positions"
        >
          {isScanning ? C.burnLpScanning : C.burnLpScanButton}
        </Button>
      </div>

      {!connected && (
        <div className="py-10 text-center text-xs text-gh-subtle">{C.burnLpScanRequired}</div>
      )}

      {connected && isScanning && (
        <div className="py-10 text-center">
          <div className="mb-2 text-xs text-gh-muted">{statusMsg}</div>
        </div>
      )}

      {connected && !isScanning && positions.length === 0 && (
        <div className="py-10 text-center">
          <div className="mb-2.5 text-sm text-gh-subtle">No positions</div>
          <div className="text-xs text-gh-muted">{C.burnLpNoPositions}</div>
        </div>
      )}

      {connected && positions.length > 0 && (
        <div className="flex flex-col gap-2.5">
          {positions.map((pos) => (
            <div
              key={pos.lpTokenMint}
              onClick={() => onSelect(pos)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSelect(pos);
              }}
              className={`cursor-pointer rounded-lg border p-3.5 transition-colors ${
                selectedMint === pos.lpTokenMint
                  ? 'border-accent bg-info/10'
                  : 'border-gh-border bg-gh-bg hover:border-gh-border-subtle'
              }`}
            >
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-accent">{pos.dex}</span>
                </div>
                <span className="text-[11px] text-positive">≈ ${pos.valueUSD.toFixed(2)}</span>
              </div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="text-gh-muted">LP Tokens:</span>
                <span className="font-mono font-bold text-gh-text">{pos.lpBalance}</span>
              </div>
              <div className="font-mono text-[10px] text-gh-subtle">
                {pos.poolAddress.slice(0, 12)}…{pos.poolAddress.slice(-8)}
              </div>
            </div>
          ))}
        </div>
      )}

      {statusMsg && !isScanning && (
        <div className="mt-3 text-center text-[11px] text-gh-muted">{statusMsg}</div>
      )}
    </div>
  );
}
