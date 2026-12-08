'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface SidebarItem {
  icon: string;
  label: string;
  href: string;
  isSwap?: boolean;
}

const menuItems: SidebarItem[] = [
  { icon: '⊞', label: 'Overview', href: '/' },
  { icon: '◎', label: 'Token Scanner', href: '/dashboard/scanner' },
  { icon: '✦', label: 'Create Token', href: '/create-token' },
  { icon: '≋', label: 'Liquidity', href: '/liquidity' },
  { icon: '◈', label: 'Burn LP', href: '/burn-liquidity' },
  { icon: '⇄', label: 'Swap', href: '#', isSwap: true },
  { icon: '⚙', label: 'Settings', href: '/settings' },
];

export const Sidebar: React.FC<{
  onSwapOpen?: () => void;
  onCollapseChange?: (collapsed: boolean) => void;
}> = ({ onSwapOpen, onCollapseChange }) => {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  const handleItem = (item: SidebarItem) => {
    if (item.isSwap) {
      onSwapOpen?.();
      setMobileOpen(false);
    } else {
      setMobileOpen(false);
    }
  };

  const SidebarContent = () => (
    <nav aria-label="Main navigation">
      {menuItems.map((item) => {
        const active = isActive(item.href);
        const content = (
          <span
            className={`flex items-center gap-3 px-3 py-2 text-xs font-bold transition-colors cursor-pointer
              ${
                active
                  ? 'border-l-2 border-gem-amber text-gem-amber bg-gem-card-hover'
                  : 'border-l-2 border-transparent text-gem-muted hover:bg-gem-card-hover hover:text-gem-text'
              }
              ${collapsed ? 'justify-center' : ''}
            `}
          >
            <span className="text-sm flex-shrink-0" aria-hidden="true">
              {item.icon}
            </span>
            {!collapsed && <span>{item.label}</span>}
          </span>
        );

        if (item.isSwap) {
          return (
            <button
              key={item.label}
              className="w-full text-left"
              onClick={() => handleItem(item)}
              title={collapsed ? item.label : undefined}
            >
              {content}
            </button>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => handleItem(item)}
            title={collapsed ? item.label : undefined}
            className="block"
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Mobile hamburger button */}
      <button
        className="fixed top-3 left-3 z-50 md:hidden bg-gem-surface border border-gem-border text-gem-text p-1.5 rounded"
        onClick={() => setMobileOpen((o) => !o)}
        aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
      >
        {mobileOpen ? '✕' : '☰'}
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden"
          style={{ background: 'rgba(0,0,0,0.6)' }}
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <aside
        className={`fixed top-0 left-0 h-full z-40 w-60 bg-gem-surface border-r border-gem-border flex flex-col transition-transform duration-200 md:hidden
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center gap-2 px-3 py-3 border-b border-gem-border">
          <span className="text-gem-amber font-bold text-sm">●</span>
          <span className="text-gem-text font-bold text-sm">Gem Hunter</span>
        </div>
        <div className="flex-1 py-2 overflow-y-auto">
          <SidebarContent />
        </div>
      </aside>

      {/* Desktop sidebar */}
      <aside
        className={`hidden md:flex flex-col fixed top-0 left-0 h-full z-40 bg-gem-surface border-r border-gem-border transition-all duration-200
          ${collapsed ? 'w-16' : 'w-60'}`}
      >
        {/* Logo */}
        <div
          className={`flex items-center border-b border-gem-border py-3 ${collapsed ? 'justify-center px-2' : 'gap-2 px-3'}`}
        >
          <span className="text-gem-amber font-bold text-base">●</span>
          {!collapsed && <span className="text-gem-text font-bold text-sm">Gem Hunter</span>}
        </div>

        {/* Menu */}
        <div className="flex-1 py-2 overflow-y-auto">
          <SidebarContent />
        </div>

        {/* Collapse toggle */}
        <button
          className="flex items-center justify-center py-3 border-t border-gem-border text-gem-subtle hover:text-gem-text text-xs"
          onClick={() => {
            const next = !collapsed;
            setCollapsed(next);
            onCollapseChange?.(next);
          }}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? '▶' : '◀ Collapse'}
        </button>
      </aside>
    </>
  );
};
