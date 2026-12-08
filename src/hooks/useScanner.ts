/**
 * useScanner — main hook for the token scanner page.
 *
 * Refactored for phase 06:
 * - Uses useMarketFeed (React Query) instead of manual setInterval
 * - Uses useScannerFilters (localStorage-backed)
 * - AbortController per cycle + inFlight guard
 * - exportCSV: formula-injection sanitized, BOM UTF-8, dated filename (GH-S11)
 * - Notifications: only when Settings.notifications=true, max 3/min
 * - No DexScreener calls from browser — all via /api/market routes (GH-F05)
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { TokenData } from '../lib/types';
import { getNotificationSettings } from '../lib/storage';
import { formatAngka } from '../lib/format';
import { useMarketFeed } from './useMarketFeed';
import { useScannerFilters } from './useScannerFilters';
import { useWatchlist } from './useWatchlist';
import type { ScanMode } from './useMarketFeed';

// Solana address regex — support standard (32-44) and pump.fun format (44+pump suffix)
const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,48}(pump)?$/i;

// ── CSV formula injection sanitizer (SEC-11 / GH-S11) ────────────────────────
// Prefixes cells starting with = + - @ \t \r with a single quote
function sanitizeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  // Strip any embedded line breaks
  const cleaned = s.replace(/[\r\n]/g, ' ');
  // Quote values containing comma, double-quote, or leading injection chars
  const injectionChars = /^[=+\-@\t\r]/;
  if (injectionChars.test(cleaned) || cleaned.includes(',') || cleaned.includes('"')) {
    // Escape double-quotes, prefix injection chars with apostrophe
    const escaped = cleaned.replace(/"/g, '""');
    const safe = injectionChars.test(escaped) ? `'${escaped}` : escaped;
    return `"${safe}"`;
  }
  return cleaned;
}

// ── Notification rate limit ───────────────────────────────────────────────────
let notifCount = 0;
let notifWindowStart = 0;
const MAX_NOTIF_PER_MIN = 3;

function canNotify(): boolean {
  const now = Date.now();
  if (now - notifWindowStart > 60_000) {
    notifCount = 0;
    notifWindowStart = now;
  }
  return notifCount < MAX_NOTIF_PER_MIN;
}

function recordNotif(): void {
  notifCount++;
}

export function useScanner() {
  const [scanMode, setScanMode] = useState<ScanMode>('both');
  const [searchQuery, setSearchQuery] = useState('');

  // Filter state from localStorage-backed hook
  const { filter, setFilter, preset, setPresetValue } = useScannerFilters();

  // Watchlist
  const { watchlist, toggleWatchlist, isWatched } = useWatchlist();

  // CA direct-fetch state
  const [caToken, setCaToken] = useState<TokenData | null>(null);
  const [caLoading, setCaLoading] = useState(false);
  const caTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const inFlightRef = useRef(false);
  const notifiedRef = useRef(new Set<string>());

  // React Query feed
  const { data: feedData, isLoading, isError, error, refetch, dataUpdatedAt } = useMarketFeed<TokenData>(scanMode);

  const tokens: TokenData[] = feedData?.data ?? [];
  const loading = isLoading;
  const errorMsg = isError ? (error?.message ?? 'Failed to fetch market data') : null;

  // Notify for new gems (only when enabled in settings)
  useEffect(() => {
    if (!tokens.length) return;
    const settings = getNotificationSettings();
    if (!settings.browserNotificationsEnabled) return;
    if (typeof window === 'undefined') return;
    if (Notification.permission !== 'granted') return;

    for (const t of tokens) {
      if (t.skor >= 80 && !notifiedRef.current.has(t.address) && canNotify()) {
        recordNotif();
        notifiedRef.current.add(t.address);
        new Notification(`Gem: ${t.nama}`, {
          body: `Score: ${t.skor} | Liq: ${formatAngka(t.liquidity)}`,
          icon: t.imageUrl || '/favicon.ico',
        });
      }
    }
  // tokens reference changes on every render from React Query — use the data array directly
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedData]);

  // CA address direct-fetch
  const fetchTokenByCA = useCallback(async (ca: string) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setCaLoading(true);
    setCaToken(null);

    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 10_000);

    try {
      const res = await fetch(`/api/market/token/${encodeURIComponent(ca.trim())}`, {
        signal: controller.signal,
      });
      clearTimeout(tid);
      if (res.ok) {
        const json = (await res.json()) as { token: TokenData };
        if (json.token) setCaToken(json.token);
      }
    } catch {
      // ignore abort or network errors
    } finally {
      clearTimeout(tid);
      inFlightRef.current = false;
      setCaLoading(false);
    }
  }, []);

  // Auto-detect CA in search and fetch it
  useEffect(() => {
    clearTimeout(caTimerRef.current);
    const q = searchQuery.trim();
    if (!q || !SOLANA_ADDRESS_RE.test(q)) {
      setCaToken(null);
      setCaLoading(false);
      return;
    }
    // Check if already in token list
    const existing = tokens.find(
      (t) =>
        t.address.toLowerCase() === q.toLowerCase() ||
        t.address.toLowerCase() === q.toLowerCase().replace(/pump$/i, ''),
    );
    if (existing) {
      setCaToken(existing);
      setCaLoading(false);
    } else {
      setCaLoading(true);
      caTimerRef.current = setTimeout(() => fetchTokenByCA(q), 600);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, fetchTokenByCA]);

  // ── Filter logic ─────────────────────────────────────────────────────────

  const applyFilter = useCallback(
    (tokenList: TokenData[]) => {
      const q = searchQuery.trim();
      const qLower = q.toLowerCase();
      const isCA = SOLANA_ADDRESS_RE.test(q);

      if (isCA) {
        const fromList = tokenList.filter(
          (t) =>
            t.address.toLowerCase() === qLower ||
            t.address.toLowerCase().startsWith(qLower.replace(/pump$/i, '')),
        );
        if (fromList.length > 0) return fromList;
        if (caToken) return [caToken];
        return [];
      }

      return tokenList.filter((t) => {
        if (
          qLower &&
          !t.nama.toLowerCase().includes(qLower) &&
          !t.simbol.toLowerCase().includes(qLower) &&
          !t.address.toLowerCase().includes(qLower)
        )
          return false;

        if (filter.riskLevel && filter.riskLevel !== 'ALL') {
          if (!t.risk || t.risk.score !== filter.riskLevel) return false;
        }

        if (t.liquidity < filter.liquidityMin) return false;
        if (filter.liqMax > 0 && t.liquidity > filter.liqMax) return false;
        if (t.volume24h < filter.volumeMin) return false;
        if (t.ageHours > filter.ageMaxJam) return false;
        if (t.priceChange1h < filter.delta1jMin) return false;
        if (t.txCount24h < filter.txnMin) return false;
        if (filter.mcapMax > 0 && t.marketCap > filter.mcapMax && t.marketCap > 0) return false;
        return true;
      });
    },
    [searchQuery, filter, caToken],
  );

  const filteredTokens = applyFilter(tokens);

  const stats = {
    total: tokens.length,
    gems: tokens.filter((t) => t.skor >= 80).length,
    mid: tokens.filter((t) => t.skor >= 50 && t.skor < 80).length,
    boosted: tokens.filter((t) => t.isBoosted).length,
    new: tokens.filter((t) => t.ageHours > 0 && t.ageHours < 1).length,
  };

  // ── Export CSV (formula-injection safe, BOM UTF-8, dated) ────────────────

  const exportCSV = useCallback(() => {
    if (filteredTokens.length === 0) return;

    const headers = ['Name', 'Symbol', 'Address', 'Price', 'Liquidity', 'Vol24h', 'MCap', 'Age(h)', 'Score', 'GemScore'];
    const rows = filteredTokens.map((t) => [
      sanitizeCsvCell(t.nama),
      sanitizeCsvCell(t.simbol),
      sanitizeCsvCell(t.address),
      sanitizeCsvCell(t.harga),
      sanitizeCsvCell(t.liquidity),
      sanitizeCsvCell(t.volume24h),
      sanitizeCsvCell(t.marketCap),
      sanitizeCsvCell(t.ageHours.toFixed(1)),
      sanitizeCsvCell(t.skor),
      sanitizeCsvCell(t.gemScore),
    ]);

    const BOM = '\uFEFF';
    const csvContent =
      BOM +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const date = new Date().toISOString().split('T')[0];
    link.setAttribute('href', url);
    link.setAttribute('download', `gem-hunter-${date}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [filteredTokens]);

  return {
    tokens: filteredTokens,
    allTokens: tokens,
    loading,
    error: errorMsg,
    searchQuery,
    setSearchQuery,
    filter,
    setFilter,
    preset,
    setPresetValue,
    scanMode,
    setScanMode,
    scanToken: () => { void refetch(); },
    stats,
    exportCSV,
    caLoading,
    caToken,
    watchlist,
    toggleWatchlist,
    isWatched,
    dataUpdatedAt,
  };
}
