'use client';

/**
 * WatchlistPanel — live price/changes for saved tokens, with local threshold alerts.
 *
 * HONESTY:
 * - Alerts are evaluated CLIENT-SIDE while this tab is open only.
 * - Browser notifications only with explicit permission.
 * - Footer MUST say: "Alerts active while this tab is open"
 */

import * as React from 'react';
import { Bell, BellOff, Plus, X } from 'lucide-react';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { TerminalPanel } from '../TerminalPanel';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { useWatchlist } from '@/hooks/useWatchlist';
import { useTerminalPoll } from '@/hooks/useTerminalPoll';
import { evaluateAllAlerts, type ThresholdAlertRule, type ThresholdAlert } from '@/lib/terminal/alerts';
import type { TokenData } from '@/lib/types';
import { formatPrice, formatUsd } from '@/lib/format';
import { cn } from '@/lib/cn';

interface TokensBatchResponse {
  data: TokenData[];
  updatedAt: number;
  source: string;
}

function useWatchlistPrices(addresses: string[]) {
  const sorted = React.useMemo(() => addresses.slice().sort(), [addresses]);
  const url = React.useMemo(
    () =>
      sorted.length === 0
        ? ''
        : `/api/market/tokens?addresses=${encodeURIComponent(sorted.slice(0, 25).join(','))}`,
    [sorted],
  );
  const key = sorted.join(',');

  return useTerminalPoll<TokensBatchResponse>({
    taskKey: `market:watchlist:${key}`,
    queryKey: ['market:watchlist', key],
    url,
    intervalMs: 15_000,
    enabled: sorted.length > 0 && url !== '',
  });
}

type AlertRulesMap = Record<string, ThresholdAlertRule[]>;

function loadRules(): AlertRulesMap {
  try {
    const raw = localStorage.getItem('gem_watchlist_alerts');
    if (!raw) return {};
    return JSON.parse(raw) as AlertRulesMap;
  } catch {
    return {};
  }
}

function saveRules(rules: AlertRulesMap): void {
  try {
    localStorage.setItem('gem_watchlist_alerts', JSON.stringify(rules));
  } catch {
    // ignore
  }
}

export function WatchlistPanel() {
  const [expanded, setExpanded] = React.useState(false);
  const { watchlist, removeFromWatchlist } = useWatchlist();
  const [rules, setRules] = React.useState<AlertRulesMap>(() => {
    if (typeof window === 'undefined') return {};
    return loadRules();
  });
  const [firedAlerts, setFiredAlerts] = React.useState<ThresholdAlert[]>([]);
  const firedKeysRef = React.useRef(new Set<string>());
  const [notifPermission, setNotifPermission] = React.useState<'default' | 'granted' | 'denied' | null>(null);

  React.useEffect(() => {
    if (typeof Notification !== 'undefined') {
      setNotifPermission(Notification.permission as 'default' | 'granted' | 'denied');
    }
  }, []);

  const { data, isLoading, isError, refetch, paused, setPaused } = useWatchlistPrices(watchlist);
  const tokens = data?.data ?? [];

  // Evaluate threshold alerts whenever prices update
  React.useEffect(() => {
    if (tokens.length === 0) return;
    const allRules = Object.values(rules).flat();
    if (allRules.length === 0) return;

    const snapshots = tokens.map((t) => ({
      address: t.address,
      price: t.harga,
      liquidity: t.liquidity,
      volume24h: t.volume24h,
    }));

    const fired = evaluateAllAlerts(allRules, snapshots);
    for (const alert of fired) {
      const key = `${alert.rule.address}|${alert.rule.metric}|${alert.rule.direction}|${alert.rule.threshold}`;
      if (!firedKeysRef.current.has(key)) {
        firedKeysRef.current.add(key);
        setFiredAlerts((prev) => [alert, ...prev].slice(0, 10));
        if (notifPermission === 'granted' && typeof Notification !== 'undefined') {
          new Notification(`Gem Hunter Alert`, {
            body: alert.message,
            icon: '/icon.svg',
          });
        }
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, rules]);

  const requestNotifPermission = async () => {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    setNotifPermission(result);
  };

  const updatedAt = data?.updatedAt ?? 0;

  return (
    <TerminalPanel
      title="Watchlist"
      source="DexScreener (local alerts)"
      updatedAt={updatedAt}
      paused={watchlist.length > 0 && paused}
      onTogglePause={() => watchlist.length > 0 && setPaused(!paused)}
      onRefresh={() => void refetch()}
      expanded={expanded}
      onToggleExpand={() => setExpanded((e) => !e)}
    >
      <div className="flex h-full flex-col">
        {/* Notification permission banner */}
        {notifPermission === 'default' && (
          <div className="flex items-center gap-2 border-b border-gh-border-subtle bg-gh-raised px-3 py-2 text-xs">
            <Bell size={12} className="text-gh-amber flex-shrink-0" />
            <span className="text-gh-muted flex-1">Enable browser notifications for alerts</span>
            <button
              className="text-info hover:underline"
              onClick={() => void requestNotifPermission()}
            >
              Enable
            </button>
          </div>
        )}
        {notifPermission === 'denied' && (
          <div className="flex items-center gap-2 border-b border-gh-border-subtle bg-gh-raised px-3 py-2 text-xs text-gh-subtle">
            <BellOff size={12} className="flex-shrink-0" />
            <span>Notifications blocked in browser settings.</span>
          </div>
        )}

        {/* Fired alerts */}
        {firedAlerts.length > 0 && (
          <div className="border-b border-gh-border-subtle bg-gh-raised px-3 py-2 space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-gh-amber">Active alerts</div>
            {firedAlerts.slice(0, 3).map((a, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-gh-amber flex-shrink-0" />
                <span className="truncate text-gh-text">{a.message}</span>
              </div>
            ))}
          </div>
        )}

        {/* Token list */}
        {isLoading && watchlist.length > 0 && (
          <div className="space-y-2 p-3">
            {watchlist.slice(0, 5).map((addr) => (
              <Skeleton key={addr} className="h-10" />
            ))}
          </div>
        )}
        {isError && (
          <div className="p-3">
            <ErrorState message="Failed to load watchlist prices" onRetry={() => void refetch()} />
          </div>
        )}
        {watchlist.length === 0 && (
          <EmptyState
            icon={<Plus size={28} />}
            title="No tokens watched"
            description="Click the star icon on any token to add it to your watchlist."
          />
        )}

        {tokens.length > 0 && (
          <div className="flex-1 overflow-auto">
            {tokens.map((t) => (
              <WatchlistRow
                key={t.address}
                token={t}
                onRemove={() => removeFromWatchlist(t.address)}
                rules={rules[t.address] ?? []}
                onUpdateRules={(r) => {
                  const updated = { ...rules, [t.address]: r };
                  setRules(updated);
                  saveRules(updated);
                }}
              />
            ))}
          </div>
        )}

        {/* Required footer */}
        <div className="mt-auto flex items-center gap-1.5 border-t border-gh-border-subtle px-3 py-2 text-[10px] text-gh-subtle">
          <Bell size={10} className="flex-shrink-0" />
          <span>Alerts active while this tab is open</span>
        </div>
      </div>
    </TerminalPanel>
  );
}

function WatchlistRow({
  token,
  onRemove,
  rules,
  onUpdateRules,
}: {
  token: TokenData;
  onRemove: () => void;
  rules: ThresholdAlertRule[];
  onUpdateRules: (rules: ThresholdAlertRule[]) => void;
}) {
  const [showRules, setShowRules] = React.useState(false);

  return (
    <div className="border-b border-gh-border-subtle">
      <div className="flex items-center gap-2 px-3 py-2 hover:bg-gh-card-hover">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-xs text-gh-text truncate">{token.simbol}</span>
            {token.risk && (
              <Badge
                variant={token.risk.score === 'HIGH' ? 'negative' : token.risk.score === 'MEDIUM' ? 'warning' : 'positive'}
                size="sm"
              >
                {token.risk.score}
              </Badge>
            )}
          </div>
          <div className="text-[10px] text-gh-subtle truncate">{token.nama}</div>
        </div>
        <div className="text-right">
          <div className="font-mono text-xs text-gh-text">
            <AnimatedNumber value={token.harga} format={formatPrice} />
          </div>
          <div className="font-mono text-[10px]">
            <span className={cn(token.priceChange1h >= 0 ? 'text-positive' : 'text-negative')}>
              {token.priceChange1h >= 0 ? '+' : ''}{token.priceChange1h.toFixed(2)}%
            </span>
            <span className="text-gh-subtle"> 1h</span>
          </div>
        </div>
        <div className="text-right hidden sm:block">
          <div className="text-[10px] text-gh-subtle">Liq</div>
          <div className="text-xs font-mono text-gh-muted">{formatUsd(token.liquidity, { compact: true })}</div>
        </div>
        <button
          onClick={() => setShowRules((s) => !s)}
          className="rounded p-1 text-gh-subtle hover:text-gh-amber hover:bg-gh-card-hover"
          title="Alert thresholds"
          aria-label={`Configure alerts for ${token.simbol}`}
        >
          <Bell size={12} />
        </button>
        <button
          onClick={onRemove}
          className="rounded p-1 text-gh-subtle hover:text-negative hover:bg-gh-card-hover"
          title="Remove from watchlist"
          aria-label={`Remove ${token.simbol} from watchlist`}
        >
          <X size={12} />
        </button>
      </div>

      {showRules && (
        <AlertRuleEditor
          address={token.address}
          symbol={token.simbol}
          rules={rules}
          onUpdateRules={onUpdateRules}
        />
      )}
    </div>
  );
}

function AlertRuleEditor({
  address,
  symbol,
  rules,
  onUpdateRules,
}: {
  address: string;
  symbol: string;
  rules: ThresholdAlertRule[];
  onUpdateRules: (rules: ThresholdAlertRule[]) => void;
}) {
  const addRule = () => {
    const rule: ThresholdAlertRule = {
      address,
      metric: 'price',
      direction: 'above',
      threshold: 0,
    };
    onUpdateRules([...rules, rule]);
  };

  const removeRule = (i: number) => {
    onUpdateRules(rules.filter((_, idx) => idx !== i));
  };

  const updateRule = (i: number, partial: Partial<ThresholdAlertRule>) => {
    onUpdateRules(rules.map((r, idx) => (idx === i ? { ...r, ...partial } : r)));
  };

  return (
    <div className="bg-gh-raised px-3 py-2 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-wider text-gh-subtle">
          Alerts for {symbol}
        </span>
        <button
          onClick={addRule}
          className="flex items-center gap-1 text-[10px] text-info hover:text-gh-text"
        >
          <Plus size={10} /> Add
        </button>
      </div>
      {rules.length === 0 && (
        <p className="text-[10px] text-gh-subtle">No alert rules. Add one above.</p>
      )}
      {rules.map((rule, i) => (
        <div key={i} className="flex items-center gap-1 text-[10px]">
          <select
            value={rule.metric}
            onChange={(e) => updateRule(i, { metric: e.target.value as ThresholdAlertRule['metric'] })}
            className="rounded border border-gh-border bg-gh-surface px-1 py-0.5 text-gh-text"
          >
            <option value="price">Price</option>
            <option value="liquidity">Liquidity</option>
            <option value="volume24h">Volume 24h</option>
          </select>
          <select
            value={rule.direction}
            onChange={(e) => updateRule(i, { direction: e.target.value as 'above' | 'below' })}
            className="rounded border border-gh-border bg-gh-surface px-1 py-0.5 text-gh-text"
          >
            <option value="above">above</option>
            <option value="below">below</option>
          </select>
          <input
            type="number"
            value={rule.threshold}
            onChange={(e) => updateRule(i, { threshold: parseFloat(e.target.value) || 0 })}
            className="w-20 rounded border border-gh-border bg-gh-surface px-1 py-0.5 font-mono text-gh-text"
          />
          <button
            onClick={() => removeRule(i)}
            className="ml-auto text-gh-subtle hover:text-negative"
          >
            <X size={10} />
          </button>
        </div>
      ))}
    </div>
  );
}
