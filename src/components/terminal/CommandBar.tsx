'use client';

/**
 * CommandBar — Ctrl+K / ⌘K global command palette.
 *
 * - Opens a Radix Dialog with scaleIn + fadeIn (P02)
 * - Input: Solana address or symbol → resolve → navigate
 * - Recent items (last 10, localStorage)
 * - On the terminal page: selects the token in the workspace (via
 *   search-param handoff ?token=… handled by the terminal page)
 */

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Search, Clock, Command as CommandIcon } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/Dialog';
import type { TokenData } from '@/lib/types';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}(pump)?$/i;
const RECENT_KEY = 'gem_command_recent';

interface RecentItem {
  address: string;
  symbol: string;
  ts: number;
}

function loadRecent(): RecentItem[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is RecentItem =>
          x != null &&
          typeof x === 'object' &&
          typeof (x as RecentItem).address === 'string' &&
          typeof (x as RecentItem).symbol === 'string',
      )
      .slice(0, 10);
  } catch {
    return [];
  }
}

function saveRecent(items: RecentItem[]): void {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(items.slice(0, 10)));
  } catch {
    // ignore
  }
}

/** Fetch the shared feed for symbol search (cache key matches terminal panels). */
function useFeedSearch() {
  return useQuery<{ data: TokenData[] }, Error>({
    queryKey: ['market:feed'],
    queryFn: async () => {
      const res = await fetch('/api/market/new?mode=both');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<{ data: TokenData[] }>;
    },
    staleTime: 15_000,
  });
}

function useCtrlK(open: () => void) {
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open]);
}

export function CommandBar() {
  const [isOpen, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [recent, setRecent] = React.useState<RecentItem[]>([]);
  const router = useRouter();

  React.useEffect(() => {
    setRecent(loadRecent());
  }, [isOpen]);

  useCtrlK(() => {
    setQuery('');
    setOpen(true);
  });

  const feed = useFeedSearch();
  const feedTokens = React.useMemo(() => feed.data?.data ?? [], [feed.data]);

  const results: Array<string | TokenData> = React.useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    if (SOLANA_ADDRESS_RE.test(q)) return [q];
    const lower = q.toLowerCase();
    return feedTokens
      .filter(
        (t) =>
          t.simbol.toLowerCase().includes(lower) ||
          t.nama.toLowerCase().includes(lower) ||
          t.address.toLowerCase().includes(lower),
      )
      .slice(0, 8);
  }, [query, feedTokens]);

  const recordRecent = (address: string, symbol: string) => {
    const next: RecentItem[] = [
      { address, symbol, ts: Date.now() },
      ...loadRecent().filter((r) => r.address !== address),
    ].slice(0, 10);
    saveRecent(next);
  };

  const go = (address: string, symbol: string) => {
    recordRecent(address, symbol);
    setOpen(false);
    // Always route through the terminal page — the ?token= handoff selects the
    // token inside the workspace (works both on and off the terminal page).
    router.push(`/app/terminal?token=${encodeURIComponent(address)}`);
  };

  const queryIsAddress = SOLANA_ADDRESS_RE.test(query.trim());

  return (
    <>
      {/* Trigger button (also usable on mobile) */}
      <button
        onClick={() => {
          setQuery('');
          setOpen(true);
        }}
        className="flex items-center gap-2 rounded-md border border-gh-border-subtle bg-gh-surface px-2.5 py-1.5 text-xs text-gh-subtle hover:text-gh-text hover:border-gh-border transition-colors"
        aria-label="Open command bar (Ctrl+K)"
      >
        <Search size={13} />
        <span className="hidden sm:inline">Search token…</span>
        <kbd className="hidden md:inline-flex items-center gap-0.5 rounded border border-gh-border-subtle px-1 py-0.5 font-mono text-[9px]">
          <CommandIcon size={9} />K
        </kbd>
      </button>

      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent className="top-[15%] translate-y-0 max-w-xl animate-scale-in">
          <DialogTitle className="sr-only">Command bar</DialogTitle>
          <div className="flex items-center gap-2 border-b border-gh-border-subtle px-3 py-2">
            <Search size={14} className="text-gh-subtle" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Paste a Solana address or type a symbol…"
              className="flex-1 bg-transparent py-1 text-sm text-gh-text outline-none placeholder:text-gh-subtle"
              aria-label="Search token by address or symbol"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && queryIsAddress) go(query.trim(), 'Address');
              }}
            />
          </div>

          <div className="max-h-[320px] overflow-auto p-2">
            {/* Results */}
            {query.trim() !== '' && (
              <>
                {queryIsAddress && (
                  <button
                    className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs text-gh-text hover:bg-gh-card-hover"
                    onClick={() => go(query.trim(), 'Address')}
                  >
                    <Search size={12} className="text-gh-subtle" />
                    Focus address <code className="font-mono text-[10px] text-gh-muted">{query.trim().slice(0, 14)}…</code>
                  </button>
                )}
                {results.map((r) => (
                  <button
                    key={typeof r === 'string' ? r : r.address}
                    className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs hover:bg-gh-card-hover"
                    onClick={() => go(typeof r === 'string' ? r : r.address, typeof r === 'string' ? 'Address' : r.simbol)}
                  >
                    <span className="font-semibold text-gh-text">
                      {typeof r === 'string' ? 'Address' : r.simbol}
                    </span>
                    <span className="truncate text-gh-subtle">
                      {typeof r === 'string' ? 'Open token' : r.nama}
                    </span>
                  </button>
                ))}
                {!queryIsAddress && results.length === 0 && feed.isSuccess && (
                  <p className="px-3 py-4 text-xs text-gh-subtle">
                    No tokens match “{query}”. Paste a full Solana address to focus any token.
                  </p>
                )}
              </>
            )}

            {/* Recent */}
            {query.trim() === '' && recent.length > 0 && (
              <div>
                <div className="px-3 pb-1 pt-2 text-[10px] uppercase tracking-wider text-gh-subtle">
                  Recent
                </div>
                {recent.map((r) => (
                  <button
                    key={r.address}
                    className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs hover:bg-gh-card-hover"
                    onClick={() => go(r.address, r.symbol)}
                  >
                    <Clock size={12} className="text-gh-subtle" />
                    <span className="font-semibold text-gh-text">{r.symbol}</span>
                    <code className="truncate text-[10px] text-gh-subtle">{r.address}</code>
                  </button>
                ))}
              </div>
            )}

            {query.trim() === '' && recent.length === 0 && (
              <p className="px-3 py-6 text-center text-xs text-gh-subtle">
                Paste a Solana address or type a token symbol. Ctrl/⌘K anywhere.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
