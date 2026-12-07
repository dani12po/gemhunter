'use client';

import React, { useState } from 'react';
import { Header } from '../../components/layout/Header';
import { Sidebar } from '../../components/layout/Sidebar';
import { SwapModal } from '../../components/swap/SwapModal';
import { EmptyState } from '../../components/ui';
import type { TokenData } from '../../lib/types';

export default function SettingsPage() {
  const [swapToken, setSwapToken] = useState<TokenData | null | undefined>(undefined);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const handleSwapOpen = (token: TokenData | null = null) => setSwapToken(token);
  const handleSwapClose = () => setSwapToken(undefined);

  return (
    <>
      <Header onSwapOpen={() => handleSwapOpen(null)} />

      <div className="flex" style={{ paddingTop: 44 }}>
        <Sidebar onSwapOpen={() => handleSwapOpen(null)} onCollapseChange={setSidebarCollapsed} />

        <main
          className="flex-1 bg-gem-bg text-gem-text min-h-screen"
          style={{
            marginLeft: sidebarCollapsed ? 64 : 240,
            padding: '24px 24px 60px',
            transition: 'margin-left 200ms',
          }}
        >
          <div className="flex items-center gap-3 mb-6">
            <h1 className="text-gem-text text-xl font-bold">
              Settings
            </h1>
            <span className="text-gem-subtle text-[10px] uppercase tracking-wider">coming soon</span>
          </div>

          <EmptyState
            icon="⚙"
            title="Settings — Coming Soon"
            description="RPC endpoint, theme, notifications, and account preferences will be configurable here."
          />
        </main>
      </div>

      {swapToken !== undefined && (
        <SwapModal
          key={swapToken?.address || 'general'}
          token={swapToken}
          onClose={handleSwapClose}
        />
      )}
    </>
  );
}
