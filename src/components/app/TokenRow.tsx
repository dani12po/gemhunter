'use client';
/**
 * TokenRow — compact single-line token summary used on the Overview page.
 * Shows: avatar, name/symbol, score, price, 1h change (sign + color), liquidity,
 * and a Swap action.
 */
import React from 'react';
import { Star } from 'lucide-react';
import { Badge, Button, TokenAvatar } from '@/components/ui';
import { formatAngka, formatHarga } from '@/lib/format';
import { OVERVIEW_CONTENT as C } from '@/content/overview';
import type { TokenData } from '@/lib/types';

export interface TokenRowProps {
  token: TokenData;
  watched: boolean;
  onToggleWatch: (address: string) => void;
  onSwap: (token: TokenData) => void;
}

export function TokenRow({ token, watched, onToggleWatch, onSwap }: TokenRowProps) {
  const up = token.priceChange1h >= 0;

  return (
    <div className="flex items-center gap-3 border-b border-gh-border-subtle px-3 py-2 last:border-0 hover:bg-gh-card-hover">
      <TokenAvatar
        src={token.imageUrl || undefined}
        symbol={token.simbol}
        size={28}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-gh-text">{token.simbol}</span>
          <Badge
            variant={token.skor >= 70 ? 'positive' : token.skor >= 50 ? 'info' : 'neutral'}
            size="sm"
          >
            {token.skor}
          </Badge>
        </div>
        <span className="block truncate text-xs text-gh-muted">{token.nama}</span>
      </div>

      <div className="hidden text-right sm:block">
        <div className="font-mono text-sm tabular-nums text-gh-text">
          ${formatHarga(token.harga)}
        </div>
        <div
          className={`font-mono text-xs tabular-nums ${up ? 'text-positive' : 'text-negative'}`}
        >
          {up ? '+' : ''}
          {token.priceChange1h.toFixed(2)}%
        </div>
      </div>

      <div className="hidden text-right md:block">
        <div className="text-[10px] uppercase tracking-wider text-gh-muted">
          {C.topLiquidity}
        </div>
        <div className="font-mono text-sm tabular-nums text-gh-text">
          ${formatAngka(token.liquidity)}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onToggleWatch(token.address)}
        aria-label={watched ? 'Remove from watchlist' : 'Add to watchlist'}
        aria-pressed={watched}
        className={`shrink-0 rounded-sm border p-1 transition-colors ${
          watched
            ? 'border-gh-amber/40 bg-gh-amber/10 text-gh-amber'
            : 'border-gh-border text-gh-subtle hover:text-gh-amber'
        }`}
      >
        <Star size={14} aria-hidden />
      </button>

      <Button
        variant="secondary"
        size="sm"
        onClick={() => onSwap(token)}
        aria-label={`Swap ${token.simbol}`}
      >
        Swap
      </Button>
    </div>
  );
}
