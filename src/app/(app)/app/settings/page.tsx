'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Shield, Flag } from 'lucide-react';
import { Switch } from '@/components/ui/Switch';
import { Button } from '@/components/ui/Button';
import { Banner, Badge, PageHeader, Skeleton } from '@/components/ui';
import pkg from '../../../../../package.json';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/Dialog';
import {
  getTradingSettings,
  setTradingSettings,
  getNotificationSettings,
  setNotificationSettings,
  clearAllUserData,
  DEFAULT_TRADING_SETTINGS,
  type TradingSettings,
  type SlippagePreset,
} from '@/lib/storage';
import { DEFAULT_NETWORK } from '@/lib/network/defaults';
import { useWalletNetwork } from '@/hooks/useWalletNetwork';

const SLIPPAGE_PRESETS: { label: string; value: SlippagePreset }[] = [
  { label: '0.5%', value: '0.5' },
  { label: '1%', value: '1' },
  { label: '2%', value: '2' },
  { label: '3%', value: '3' },
  { label: '5%', value: '5' },
  { label: 'Custom', value: 'custom' },
];

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-4 border-b border-gh-border-subtle last:border-0">
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-gh-text">{label}</div>
        {description && <div className="text-xs text-gh-muted mt-0.5">{description}</div>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-gh-subtle text-[10px] font-semibold uppercase tracking-widest mb-2 mt-6 first:mt-0">
      {children}
    </div>
  );
}

// ── Trial & quota panel ────────────────────────────────────────────────────

interface TrialStatusData {
  features: Record<string, { remaining: number; total: number }>;
  aiQuota: { remaining: number; limit: number; resetAt: number } | null;
}

function TrialUsagePanel() {
  const [data, setData] = useState<TrialStatusData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch('/api/trial/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: TrialStatusData | null) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-gh-card border border-gh-border rounded-lg px-4 py-3 space-y-2">
        <Skeleton variant="line" />
        <Skeleton variant="line" width="70%" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-gh-card border border-gh-border rounded-lg px-4 py-3 text-xs text-gh-muted">
        Trial usage not available.
      </div>
    );
  }

  const featureEntries = Object.entries(data.features ?? {});

  return (
    <div className="bg-gh-card border border-gh-border rounded-lg px-4 py-2 space-y-1">
      {featureEntries.length > 0 ? featureEntries.map(([featureId, usage]) => (
        <div key={featureId} className="flex items-center justify-between gap-2 py-1.5 border-b border-gh-border-subtle last:border-0">
          <span className="text-xs text-gh-muted font-mono">{featureId}</span>
          <div className="flex items-center gap-2">
            <Badge variant={usage.remaining > 0 ? 'positive' : 'neutral'} size="sm">
              {usage.remaining}/{usage.total} left
            </Badge>
          </div>
        </div>
      )) : (
        <p className="py-2 text-xs text-gh-muted">No trial usage recorded yet.</p>
      )}

      {data.aiQuota && (
        <div className="pt-2 border-t border-gh-border-subtle">
          <div className="flex items-center justify-between gap-2 py-1">
            <span className="text-xs text-gh-muted">AI quota today</span>
            <Badge variant={data.aiQuota.remaining > 0 ? 'info' : 'warning'} size="sm">
              {data.aiQuota.remaining}/{data.aiQuota.limit} remaining
            </Badge>
          </div>
          <p className="text-[10px] text-gh-subtle">
            Resets at {new Date(data.aiQuota.resetAt).toLocaleTimeString()}
          </p>
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  const { network: walletNetwork, label: walletNetworkLabel } = useWalletNetwork();
  const [trading, setTrading] = useState<TradingSettings>(DEFAULT_TRADING_SETTINGS);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setTrading(getTradingSettings());
    setNotificationsEnabled(getNotificationSettings().browserNotificationsEnabled);
    setMounted(true);
  }, []);

  const updateTrading = useCallback((patch: Partial<TradingSettings>) => {
    setTrading((prev) => {
      const next = { ...prev, ...patch };
      setTradingSettings(next);
      return next;
    });
  }, []);

  async function handleNotificationToggle(checked: boolean) {
    if (checked) {
      // Request permission only on explicit user click (GH-S11 / SEC-13)
      if (typeof window !== 'undefined' && 'Notification' in window) {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          // User denied — do not enable
          return;
        }
      }
    }
    setNotificationsEnabled(checked);
    setNotificationSettings({ browserNotificationsEnabled: checked });
  }

  const handleClearData = () => {
    clearAllUserData();
    // Reset local state to defaults
    setTrading(DEFAULT_TRADING_SETTINGS);
    setNotificationsEnabled(false);
  };

  const networkMismatch =
    mounted &&
    walletNetwork &&
    walletNetwork !== 'unknown' &&
    walletNetwork !== DEFAULT_NETWORK;

  if (!mounted) return null;

  return (
    <div className="max-w-[600px] space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Trading defaults, notifications, and local data"
      />

      {/* ── Network ─────────────────────────────────────────────────────── */}
      <SectionTitle>Network</SectionTitle>
      <div className="bg-gh-card border border-gh-border rounded-lg px-4">
        <SettingRow
          label="App network"
          description="Configured via NEXT_PUBLIC_SOLANA_NETWORK"
        >
          <span className="text-xs font-mono text-gh-amber">{DEFAULT_NETWORK}</span>
        </SettingRow>
        <SettingRow label="Wallet network">
          <span className="text-xs font-mono text-gh-muted">
            {walletNetworkLabel ?? 'Not connected'}
          </span>
        </SettingRow>
      </div>

      {networkMismatch && (
        <Banner variant="warning">
          <p className="text-sm">
            Wallet is on <strong>{walletNetwork}</strong> but the app is configured for{' '}
            <strong>{DEFAULT_NETWORK}</strong>. Switch your wallet network to avoid failed
            transactions.
          </p>
        </Banner>
      )}

      {/* ── Trading defaults ─────────────────────────────────────────────── */}
      <SectionTitle>Trading defaults</SectionTitle>
      <div className="bg-gh-card border border-gh-border rounded-lg px-4">
        {/* Slippage */}
        <SettingRow
          label="Default slippage"
          description="Applied to all swaps unless overridden per swap"
        >
          <div className="flex flex-wrap gap-1 justify-end">
            {SLIPPAGE_PRESETS.map(({ label, value }) => (
              <button
                key={value}
                onClick={() => updateTrading({ slippagePreset: value })}
                className={`text-xs px-2 py-1 rounded-md border transition-colors ${
                  trading.slippagePreset === value
                    ? 'bg-gh-amber/10 border-gh-amber/40 text-gh-amber'
                    : 'border-gh-border text-gh-muted hover:border-gh-border-subtle hover:text-gh-text bg-gh-raised'
                }`}
                aria-pressed={trading.slippagePreset === value}
              >
                {label}
              </button>
            ))}
          </div>
        </SettingRow>

        {/* Custom slippage input */}
        {trading.slippagePreset === 'custom' && (
          <SettingRow label="Custom slippage (bps)" description="1 bps = 0.01%">
            <input
              type="number"
              min={0}
              max={5000}
              value={trading.customSlippageBps}
              onChange={(e) =>
                updateTrading({
                  customSlippageBps: Math.max(0, Math.min(5000, Number(e.target.value))),
                })
              }
              className="w-24 text-xs px-2 py-1.5 rounded-md border border-gh-border bg-gh-raised text-gh-text focus:outline-none focus:border-gh-amber/50"
            />
          </SettingRow>
        )}

        {/* Priority fee */}
        <SettingRow
          label="Priority fee"
          description="Auto: uses dynamic fee; Off: no priority fee"
        >
          <div className="flex gap-1">
            {(['auto', 'off'] as const).map((opt) => (
              <button
                key={opt}
                onClick={() => updateTrading({ priorityFee: opt })}
                className={`text-xs px-3 py-1 rounded-md border capitalize transition-colors ${
                  trading.priorityFee === opt
                    ? 'bg-gh-amber/10 border-gh-amber/40 text-gh-amber'
                    : 'border-gh-border text-gh-muted hover:border-gh-border-subtle hover:text-gh-text bg-gh-raised'
                }`}
                aria-pressed={trading.priorityFee === opt}
              >
                {opt}
              </button>
            ))}
          </div>
        </SettingRow>

        {/* Confirm before swap */}
        <SettingRow
          label="Confirm before swap"
          description="Show a confirmation dialog before submitting swap transactions"
        >
          <Switch
            checked={trading.confirmBeforeSwap}
            onCheckedChange={(checked) => updateTrading({ confirmBeforeSwap: checked })}
            aria-label="Confirm before swap"
          />
        </SettingRow>
      </div>

      {/* ── Notifications ────────────────────────────────────────────────── */}
      <SectionTitle>Notifications</SectionTitle>
      <div className="bg-gh-card border border-gh-border rounded-lg px-4">
        <SettingRow
          label="Browser notifications"
          description="Notify when a scan completes or a watchlist token moves significantly"
        >
          <Switch
            checked={notificationsEnabled}
            onCheckedChange={handleNotificationToggle}
            aria-label="Enable browser notifications"
          />
        </SettingRow>
      </div>

      {/* ── Data ─────────────────────────────────────────────────────────── */}
      <SectionTitle>Data</SectionTitle>
      <div className="bg-gh-card border border-gh-border rounded-lg px-4">
        <SettingRow
          label="Clear local data"
          description="Removes scanner filters, watchlist, and cached settings stored in your browser"
        >
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="destructive" size="sm">
                Clear data
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Clear local data?</DialogTitle>
                <DialogDescription>
                  This will delete your scanner filters, watchlist, and cached preferences. This
                  action cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="ghost" size="sm">
                    Cancel
                  </Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="destructive" size="sm" onClick={handleClearData}>
                    Clear data
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </SettingRow>
      </div>

      {/* ── Usage & Quotas ───────────────────────────────────────────────── */}
      <SectionTitle>Usage &amp; Quotas</SectionTitle>
      <TrialUsagePanel />

      {/* ── About ───────────────────────────────────────────────────────── */}
      <SectionTitle>About</SectionTitle>
      <div className="bg-gh-card border border-gh-border rounded-lg px-4">
        <SettingRow label="App version" description="From package.json">
          <span className="font-mono text-xs text-gh-muted">v{pkg.version}</span>
        </SettingRow>
        <SettingRow
          label="Security & privacy"
          description="How Gem Hunter handles keys, data, and network access"
        >
          <Link
            href="/security"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-info hover:underline"
          >
            <Shield size={14} aria-hidden />
            /security
          </Link>
        </SettingRow>
        <SettingRow
          label="Report an issue"
          description="Send feedback or report a bug"
        >
          {/* TODO: replace with the real support/tracker URL before launch */}
          <a
            href="mailto:support@example.com"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-info hover:underline"
          >
            <Flag size={14} aria-hidden />
            Report an issue
          </a>
        </SettingRow>
      </div>
    </div>
  );
}
