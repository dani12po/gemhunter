'use client';

/**
 * TokenSelectorModal — search tokens by name/symbol/mint address, with the
 * popular list, the user's balances, and a virtualized scroll list.
 * Mint lookups go through /api/jupiter/token-info (server proxy).
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Search, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, Skeleton } from '@/components/ui';
import { TRADE_CONTENT, TRADE_CONTENT as C } from '@/content/trade';
import {
  POPULAR_TOKENS,
  isBase58Address,
  type SwapToken,
} from '@/lib/swap/tokens';

interface TokenSelectorModalProps {
  onSelect: (token: SwapToken) => void;
  onClose: () => void;
  disabledMint?: string;
  /** Formatted balances keyed by mint */
  balances?: Record<string, string>;
  /** Tokens the wallet currently holds (for a "Your tokens" section) */
  userTokens?: SwapToken[];
  open?: boolean;
}

export const TokenSelectorModal: React.FC<TokenSelectorModalProps> = ({
  onSelect,
  onClose,
  disabledMint,
  balances = {},
  userTokens = [],
  open = true,
}) => {
  const [search, setSearch] = useState('');
  const [lookup, setLookup] = useState<
    { state: 'idle' } | { state: 'loading' } | { state: 'found'; token: SwapToken } | { state: 'notfound' } | { state: 'error' }
  >({ state: 'idle' });

  const scrollRef = useRef<HTMLDivElement>(null);

  const query = search.trim();
  const isAddress = query.length >= 32 && isBase58Address(query);

  useEffect(() => {
    if (!isAddress) {
      setLookup({ state: 'idle' });
      return;
    }
    let cancelled = false;
    setLookup({ state: 'loading' });
    fetch(`/api/jupiter/token-info?mint=${encodeURIComponent(query)}`)
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) {
          setLookup({ state: res.status === 404 ? 'notfound' : 'error' });
          return;
        }
        const token = (await res.json()) as SwapToken;
        setLookup({ state: 'found', token });
      })
      .catch(() => {
        if (!cancelled) setLookup({ state: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [isAddress, query]);

  // Combined list: user-held tokens first, then popular, deduped by mint
  const list = useMemo(() => {
    const held = userTokens.filter((t) => !POPULAR_TOKENS.some((p) => p.mint === t.mint));
    const popular = [...POPULAR_TOKENS];
    const lower = query.toLowerCase();
    const match = (t: SwapToken) =>
      !lower ||
      t.symbol.toLowerCase().includes(lower) ||
      t.name.toLowerCase().includes(lower) ||
      t.mint.toLowerCase().includes(lower);
    return [...held, ...popular].filter(match);
  }, [userTokens, query]);

  const virtualizer = useVirtualizer({
    count: list.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 56,
    overscan: 8,
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md p-0 gap-0">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2">
            {C.tokenSelectorTitle}
            <button
              type="button"
              onClick={onClose}
              aria-label={C.closeButton}
              className="rounded-sm p-1 text-gh-muted hover:text-gh-text hover:bg-gh-card-hover"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </DialogTitle>
        </DialogHeader>

        <div className="border-b border-gh-border-subtle p-3">
          <div className="relative">
            <Search
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gh-subtle"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={C.tokenSelectorSearchPlaceholder}
              aria-label={C.tokenSelectorSearchPlaceholder}
              className="h-10 w-full rounded-md border border-gh-border bg-gh-card pl-9 pr-3 text-sm text-gh-text placeholder:text-gh-subtle focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        {isAddress && (
          <div className="border-b border-gh-border-subtle p-3 text-sm">
            {lookup.state === 'loading' && (
              <div className="flex items-center gap-3">
                <Skeleton className="h-8 w-8 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-3 w-40" />
                </div>
              </div>
            )}
            {lookup.state === 'found' && (
              <TokenRow
                token={lookup.token}
                balance={balances[lookup.token.mint]}
                disabled={lookup.token.mint === disabledMint}
                onSelect={onSelect}
              />
            )}
            {lookup.state === 'notfound' && (
              <p className="text-xs text-negative">{C.tokenSelectorNoResults}</p>
            )}
            {lookup.state === 'error' && (
              <p className="text-xs text-negative">{C.errorFallback}</p>
            )}
          </div>
        )}

        <div ref={scrollRef} className="max-h-80 overflow-y-auto">
          {list.length === 0 ? (
            <p className="p-4 text-sm text-gh-muted">{C.tokenSelectorNoResults}</p>
          ) : (
            // Dynamic value (total list height) required by @tanstack/react-virtual
            <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
              {virtualizer.getVirtualItems().map((item) => {
                const token = list[item.index];
                const isHeld = userTokens.some((u) => u.mint === token.mint);
                return (
                  <div
                    key={token.mint}
                    data-index={item.index}
                    ref={virtualizer.measureElement}
                    className="absolute left-0 top-0 w-full"
                    // Dynamic value (row offset) required by @tanstack/react-virtual
                    style={{ transform: `translateY(${item.start}px)` }}
                  >
                    <TokenRow
                      token={token}
                      balance={balances[token.mint]}
                      disabled={token.mint === disabledMint}
                      badge={isHeld ? 'held' : undefined}
                      onSelect={onSelect}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

function TokenRow({
  token,
  balance,
  disabled,
  badge,
  onSelect,
}: {
  token: SwapToken;
  balance?: string;
  disabled?: boolean;
  badge?: 'held';
  onSelect: (t: SwapToken) => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect(token)}
      className={`flex w-full items-center gap-3 px-3 py-2 text-left transition-colors ${
        disabled
          ? 'cursor-not-allowed opacity-40'
          : 'hover:bg-gh-card-hover'
      }`}
    >
      {token.logoURI ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={token.logoURI} alt="" className="h-8 w-8 rounded-full object-cover" loading="lazy" />
      ) : (
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-raised text-[11px] font-semibold text-gh-muted">
          {token.symbol.slice(0, 2)}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-gh-text">{token.symbol}</span>
            {badge === 'held' && (
              <span className="rounded-sm border border-gh-border px-1 text-[10px] text-gh-muted">
                {TRADE_CONTENT.tokenSelectorHeldBadge}
              </span>
            )}
        </span>
        <span className="block truncate text-xs text-gh-muted">{token.name}</span>
      </span>
      <span className="font-mono text-xs text-positive">{balance || '0'}</span>
    </button>
  );
}
