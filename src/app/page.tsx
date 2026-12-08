'use client';

import React, { useState } from 'react';
import { Header } from '../components/layout/Header';
import { Sidebar } from '../components/layout/Sidebar';
import { RpcConfigBanner } from '../components/shared/RpcConfigBanner';
import { StatCard, EmptyState, Badge } from '../components/ui';
import { SwapModal } from '../components/swap/SwapModal';
import type { TokenData } from '../lib/types';

export default function Home() {
  const [swapToken, setSwapToken] = useState<TokenData | null | undefined>(undefined);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const handleSwapOpen = (token: TokenData | null = null) => {
    setSwapToken(token);
  };

  const handleSwapClose = () => {
    setSwapToken(undefined);
  };

  return (
    <>
      <RpcConfigBanner />
      <Header onSwapOpen={() => handleSwapOpen(null)} />

      <div className="flex" style={{ paddingTop: 44 }}>
        {/* Sidebar */}
        <Sidebar onSwapOpen={() => handleSwapOpen(null)} onCollapseChange={setSidebarCollapsed} />

        {/* Main content */}
        <main
          className="flex-1 bg-gem-bg text-gem-text min-h-screen"
          style={{
            marginLeft: sidebarCollapsed ? 64 : 240,
            padding: '24px 24px 60px',
            fontFamily: 'Trebuchet MS, Verdana, sans-serif',
            fontSize: 13,
            transition: 'margin-left 200ms',
          }}
        >
          {/* Page title */}
          <div className="flex items-center gap-3 mb-6">
            <h1
              className="text-gem-text text-xl font-bold"
              style={{ fontFamily: 'Trebuchet MS, Verdana, sans-serif' }}
            >
              GEM HUNTER — Overview
            </h1>
            <Badge variant="warning" size="sm">
              BETA
            </Badge>
          </div>

          {/* Chain selector */}
          <div className="mb-6 flex items-center gap-3">
            <span className="text-gem-subtle text-[11px] uppercase tracking-wider">Chain:</span>
            <select
              disabled
              className="bg-gem-card border border-gem-border text-gem-muted text-xs px-2 py-1 cursor-not-allowed opacity-70"
            >
              <option>Solana (mainnet)</option>
            </select>
            <span className="text-gem-subtle text-[10px]">More chains coming soon</span>
          </div>

          {/* Market Summary */}
          <section className="mb-8">
            <div className="text-gem-subtle text-[10px] uppercase tracking-wider mb-3">
              Market Summary
            </div>
            <div className="stats-bar">
              <StatCard label="Tokens Scanned Today" value="—" accentColor="#f5a623" />
              <StatCard label="Top Gainer" value="—" accentColor="#5cb85c" />
              <StatCard label="Trending Narrative" value="—" accentColor="#5b9bd5" />
              <StatCard label="Active Wallets" value="—" accentColor="#9945ff" />
            </div>
            <p className="text-gem-subtle text-[10px] mt-2">Live data coming soon</p>
          </section>

          {/* Watchlist */}
          <section className="mb-8">
            <div className="text-gem-subtle text-[10px] uppercase tracking-wider mb-3">
              Watchlist
            </div>
            <EmptyState
              icon="★"
              title="No tokens in watchlist"
              description="Save tokens from the scanner to track them here"
            />
          </section>

          {/* Recent Activity */}
          <section className="mb-8">
            <div className="text-gem-subtle text-[10px] uppercase tracking-wider mb-3">
              Recent Activity
            </div>
            <EmptyState
              icon="◷"
              title="No recent activity"
              description="Your recent scans and swaps will appear here"
            />
          </section>

          {/* Subscription Usage */}
          <section className="mb-8">
            <div className="text-gem-subtle text-[10px] uppercase tracking-wider mb-3">
              Subscription
            </div>
            <EmptyState
              icon="◈"
              title="Free Tier Active"
              description="Upgrade to Pro for unlimited scans and AI insights"
            />
          </section>
        </main>
      </div>

      {/* Swap Modal */}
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
