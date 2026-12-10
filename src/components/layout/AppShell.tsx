'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';
import {
  LayoutDashboard,
  ScanLine,
  ArrowLeftRight,
  CirclePlus,
  Droplets,
  Flame,
  BrainCircuit,
  CreditCard,
  Settings,
  Code2,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Wallet,
  Monitor,
  Hourglass,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Tooltip } from '@/components/ui/Tooltip';
import { NetworkPill } from '@/components/ui/NetworkPill';
import { useWalletNetwork } from '@/hooks/useWalletNetwork';
import { SwapModal } from '@/components/swap/SwapModal';
import { useAppContext } from '@/lib/context/AppContext';
import { CommandBar } from '@/components/terminal/CommandBar';

const WalletMultiButtonDynamic = dynamic(
  async () => (await import('@solana/wallet-adapter-react-ui')).WalletMultiButton,
  { ssr: false },
);

// NetworkPill connected to wallet network detection
function NetworkPillConnected() {
  const { network } = useWalletNetwork();
  return <NetworkPill network={network} />;
}

// ── Nav structure ─────────────────────────────────────────────────────────────

interface NavItem {
  icon: LucideIcon;
  label: string;
  href: string;
  badge?: string;
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

const NAV: NavGroup[] = [
  {
    group: '',
    items: [
      { icon: Monitor, label: 'Terminal', href: '/app/terminal' },
      { icon: LayoutDashboard, label: 'Overview', href: '/app' },
      { icon: ScanLine, label: 'Scanner', href: '/app/scanner' },
    ],
  },
  {
    group: 'Trade',
    items: [
      { icon: ArrowLeftRight, label: 'Swap', href: '/app/swap' },
      { icon: CirclePlus, label: 'Create Token', href: '/app/create-token' },
      { icon: Droplets, label: 'Liquidity', href: '/app/liquidity' },
      { icon: Flame, label: 'Burn LP', href: '/app/burn-lp' },
    ],
  },
  {
    group: 'Intelligence',
    items: [
      { icon: BrainCircuit, label: 'AI Research', href: '/app/ai-research' },
      { icon: Wallet, label: 'Wallet', href: '/app/wallet' },
    ],
  },
  // P05: DeFi / Opportunities / Research removed from the active nav list.
  // Their routes still exist; they are grouped behind the single
  // "Coming soon" entry rendered below (roadmap pages, not advertised).
  {
    group: 'Account',
    items: [
      { icon: CreditCard, label: 'Subscription', href: '/app/subscription' },
      { icon: Settings, label: 'Settings', href: '/app/settings' },
      { icon: Code2, label: 'Developers', href: '/app/developers' },
    ],
  },
];

// Bottom tab bar items (mobile)
const BOTTOM_TABS = [
  { icon: LayoutDashboard, label: 'Overview', href: '/app', isSwap: false, isMore: false },
  { icon: ScanLine, label: 'Scanner', href: '/app/scanner', isSwap: false, isMore: false },
  { icon: ArrowLeftRight, label: 'Swap', href: '/app/swap', isSwap: true, isMore: false },
  { icon: CirclePlus, label: 'Create', href: '/app/create-token', isSwap: false, isMore: false },
  { icon: MoreHorizontal, label: 'More', href: '#', isSwap: false, isMore: true },
];

const COLLAPSED_STORAGE_KEY = 'gem_sidebar_collapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeCollapsed(v: boolean): void {
  try {
    localStorage.setItem(COLLAPSED_STORAGE_KEY, String(v));
  } catch {
    // ignore write errors (private mode, quota exceeded, etc.)
  }
}

// ── Sidebar nav item ──────────────────────────────────────────────────────────

function SidebarNavItem({
  item,
  collapsed,
  onClick,
}: {
  item: NavItem;
  collapsed: boolean;
  onClick?: () => void;
}) {
  const pathname = usePathname();
  // Exact match for /app, prefix match for sub-routes
  const active = item.href === '/app' ? pathname === '/app' : pathname.startsWith(item.href);

  const Icon = item.icon;
  const content = (
    <span
      className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer select-none ${
        active
          ? 'bg-gh-amber/10 text-gh-amber border border-gh-amber/30'
          : 'text-gh-muted hover:bg-gh-card-hover hover:text-gh-text border border-transparent'
      } ${collapsed ? 'justify-center' : ''}`}
    >
      <Icon size={16} strokeWidth={1.75} className="flex-shrink-0" />
      {!collapsed && <span>{item.label}</span>}
      {!collapsed && item.badge && (
        <span className="ml-auto rounded-sm border border-gh-border bg-raised px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-gh-subtle">
          {item.badge}
        </span>
      )}
    </span>
  );

  if (collapsed) {
    return (
      <Tooltip content={item.label} side="right">
        <Link href={item.href} onClick={onClick} className="block mx-1 my-0.5">
          {content}
        </Link>
      </Tooltip>
    );
  }

  return (
    <Link href={item.href} onClick={onClick} className="block mx-1 my-0.5">
      {content}
    </Link>
  );
}

// ── Sidebar content ───────────────────────────────────────────────────────────

function SidebarContent({
  collapsed,
  onCollapse,
  onItemClick,
}: {
  collapsed: boolean;
  onCollapse: (v: boolean) => void;
  onItemClick?: () => void;
}) {
  return (
    <nav aria-label="Main navigation" className="flex flex-col h-full">
      {/* Logo */}
      <div
        className={`flex items-center border-b border-gh-border-subtle flex-shrink-0 ${
          collapsed ? 'justify-center px-2' : 'gap-2 px-4'
        }`}
        style={{ height: 56 }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          className="flex-shrink-0"
        >
          <polygon
            points="10,2 17,7 14,18 6,18 3,7"
            fill="none"
            stroke="var(--gh-amber)"
            strokeWidth="1.5"
          />
          <polygon
            points="10,2 17,7 10,10 3,7"
            fill="var(--gh-amber)"
            fillOpacity="0.3"
            stroke="var(--gh-amber)"
            strokeWidth="0.5"
          />
        </svg>
        {!collapsed && (
          <span className="text-gh-text font-semibold text-sm whitespace-nowrap">Gem Hunter</span>
        )}
      </div>

      {/* Nav groups */}
      <div className="flex-1 overflow-y-auto py-2">
        {NAV.map((group) => (
          <div key={group.group || '__top'} className={group.group ? 'mt-3' : ''}>
            {group.group && !collapsed && (
              <div className="text-gh-subtle text-[10px] font-semibold uppercase tracking-widest px-4 mb-1">
                {group.group}
              </div>
            )}
            {group.items.map((item) => (
              <SidebarNavItem
                key={item.href}
                item={item}
                collapsed={collapsed}
                onClick={onItemClick}
              />
            ))}
          </div>
        ))}

        {/* Single "Coming soon" entry for the former Planned pages (P05).
            Routes remain reachable; the nav no longer advertises empty pages. */}
        <div className="mt-3">
          {!collapsed && (
            <div className="text-gh-subtle text-[10px] font-semibold uppercase tracking-widest px-4 mb-1">
              Coming soon
            </div>
          )}
          <Tooltip
            content="DeFi, Opportunities, Research — in the roadmap. Pages not yet connected."
            side="right"
          >
            <span
              className={`flex items-center gap-3 px-3 py-2 mx-1 my-0.5 rounded-md text-sm font-medium text-gh-subtle cursor-default border border-transparent ${
                collapsed ? 'justify-center' : ''
              }`}
            >
              <Hourglass size={16} strokeWidth={1.75} className="flex-shrink-0" />
              {!collapsed && <span>Coming soon</span>}
            </span>
          </Tooltip>
        </div>
      </div>

      {/* Collapse toggle (desktop only) */}
      <button
        className="hidden md:flex items-center justify-center gap-1.5 py-3 border-t border-gh-border-subtle text-gh-subtle hover:text-gh-text text-xs transition-colors flex-shrink-0"
        onClick={() => onCollapse(!collapsed)}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? (
          <ChevronRight size={14} />
        ) : (
          <>
            <ChevronLeft size={14} />
            <span>Collapse</span>
          </>
        )}
      </button>
    </nav>
  );
}

// ── Mobile "More" sheet ───────────────────────────────────────────────────────

function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  // Items not in bottom tab bar
  const bottomHrefs = new Set(BOTTOM_TABS.filter((t) => !t.isMore && !t.isSwap).map((t) => t.href));
  const moreItems = NAV.flatMap((g) => g.items.filter((i) => !bottomHrefs.has(i.href)));

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 md:hidden"
        style={{ background: 'rgba(0,0,0,0.6)' }}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-gh-surface border-t border-gh-border rounded-t-xl"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        role="dialog"
        aria-modal="true"
        aria-label="More options"
      >
        <div className="flex justify-between items-center px-4 py-3 border-b border-gh-border-subtle">
          <span className="text-gh-text font-semibold text-sm">More</span>
          <button onClick={onClose} aria-label="Close more menu" className="text-gh-muted hover:text-gh-text">
            <X size={18} />
          </button>
        </div>
        <nav className="py-2">
          {moreItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className="flex items-center gap-3 px-4 py-3 text-gh-muted hover:bg-gh-card-hover hover:text-gh-text transition-colors text-sm"
              >
                <Icon size={16} strokeWidth={1.75} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}

// ── AppShell ──────────────────────────────────────────────────────────────────

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const initialized = useRef(false);
  const pathname = usePathname();

  const { swapModalOpen, selectedToken, closeSwapModal, openSwapModal } = useAppContext();

  // Read collapse state from localStorage on mount
  useEffect(() => {
    if (!initialized.current) {
      setCollapsed(readCollapsed());
      initialized.current = true;
      setMounted(true);
    }
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  const handleCollapse = (v: boolean) => {
    setCollapsed(v);
    writeCollapsed(v);
  };

  const sidebarWidth = collapsed ? 72 : 248;

  return (
    <>
      {/* Skip link */}
      <a
        id="skip-link"
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-gh-amber focus:text-gh-bg focus:px-3 focus:py-1.5 focus:rounded focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden"
          style={{ background: 'rgba(0,0,0,0.6)' }}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile drawer */}
      <aside
        className={`fixed top-0 left-0 h-full z-50 w-60 bg-gh-surface border-r border-gh-border-subtle flex flex-col transition-transform duration-200 md:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Mobile navigation"
      >
        <SidebarContent
          collapsed={false}
          onCollapse={() => {}}
          onItemClick={() => setMobileOpen(false)}
        />
      </aside>

      {/* Desktop sidebar */}
      <aside
        className="hidden md:flex flex-col fixed top-0 left-0 h-full z-40 bg-gh-surface border-r border-gh-border-subtle transition-all duration-200"
        style={{ width: sidebarWidth }}
        aria-label="Sidebar navigation"
      >
        <SidebarContent collapsed={collapsed} onCollapse={handleCollapse} />
      </aside>

      {/* Topbar */}
      <header
        className="fixed top-0 right-0 z-30 bg-gh-surface border-b border-gh-border-subtle flex items-center gap-2 px-4 transition-all duration-200"
        style={{ height: 56, left: mounted ? sidebarWidth : 0 }}
      >
        {/* Mobile menu button */}
        <button
          className="md:hidden text-gh-muted hover:text-gh-text p-1 rounded transition-colors"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <div className="flex-1" />

        <div className="flex items-center gap-2">
          <CommandBar />

          {mounted && <NetworkPillConnected />}

          <button
            onClick={() => openSwapModal(null)}
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-md bg-gh-amber text-gh-bg hover:bg-gh-amber-dim transition-colors"
            aria-label="Open Quick Swap"
          >
            <ArrowLeftRight size={14} strokeWidth={2} />
            <span className="hidden sm:inline">Quick Swap</span>
          </button>

          {mounted && (
            <WalletMultiButtonDynamic
              className="wallet-adapter-button"
              style={{ height: 36, fontSize: 13 }}
            />
          )}
        </div>
      </header>

      {/* Main content area — offset by sidebar width on desktop */}
      <main
        id="content"
        tabIndex={-1}
        className="min-h-screen bg-gh-bg text-gh-text outline-none transition-all duration-200"
        style={{
          paddingTop: 56, // matches topbar height
          paddingBottom: 'calc(56px + env(safe-area-inset-bottom))',
          marginLeft: mounted ? sidebarWidth : 0,
        }}
      >
        <div className="max-w-[1440px] px-4 md:px-6 py-6">
          {children}
        </div>
      </main>

      {/* Mobile bottom tab bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 md:hidden bg-gh-surface border-t border-gh-border-subtle flex items-center"
        style={{
          paddingBottom: 'env(safe-area-inset-bottom)',
          height: 'calc(56px + env(safe-area-inset-bottom))',
        }}
        aria-label="Mobile tab bar"
      >
        {BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;

          if (tab.isSwap) {
            return (
              <button
                key="swap-tab"
                onClick={() => openSwapModal(null)}
                className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-gh-muted hover:text-gh-amber transition-colors"
                aria-label="Open Quick Swap"
              >
                <Icon size={20} strokeWidth={1.75} />
                <span className="text-[10px]">{tab.label}</span>
              </button>
            );
          }

          if (tab.isMore) {
            return (
              <button
                key="more-tab"
                onClick={() => setMoreOpen(true)}
                className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-gh-muted hover:text-gh-amber transition-colors"
                aria-label="More navigation options"
                aria-expanded={moreOpen}
              >
                <Icon size={20} strokeWidth={1.75} />
                <span className="text-[10px]">{tab.label}</span>
              </button>
            );
          }

          const active = tab.href === '/app' ? pathname === '/app' : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 transition-colors ${
                active ? 'text-gh-amber' : 'text-gh-muted hover:text-gh-text'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={20} strokeWidth={1.75} />
              <span className="text-[10px]">{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />

      {/* Global Swap Modal — single instance per AppShell */}
      {swapModalOpen && <SwapModal token={selectedToken} onClose={closeSwapModal} />}
    </>
  );
}
