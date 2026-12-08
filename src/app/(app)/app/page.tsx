import type { Metadata } from 'next';
import { StatCard, EmptyState, Badge } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Overview',
  robots: { index: false, follow: false },
};

export default function AppOverviewPage() {
  return (
    <div>
      {/* Page title */}
      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-gh-text text-xl font-bold">Overview</h1>
        <Badge variant="warning" size="sm">
          BETA
        </Badge>
      </div>

      {/* Market Summary */}
      <section className="mb-8">
        <div className="text-gh-subtle text-[10px] uppercase tracking-wider mb-3">
          Market Summary
        </div>
        <div className="stats-bar">
          <StatCard label="Tokens Scanned Today" value="—" />
          <StatCard label="Top Gainer" value="—" />
          <StatCard label="Trending Narrative" value="—" />
          <StatCard label="Active Wallets" value="—" />
        </div>
        <p className="text-gh-subtle text-[10px] mt-2">
          Live data coming in phase 08.
        </p>
      </section>

      {/* Watchlist */}
      <section className="mb-8">
        <div className="text-gh-subtle text-[10px] uppercase tracking-wider mb-3">Watchlist</div>
        <EmptyState
          title="No tokens in watchlist"
          description="Save tokens from the scanner to track them here"
        />
      </section>

      {/* Recent Activity */}
      <section className="mb-8">
        <div className="text-gh-subtle text-[10px] uppercase tracking-wider mb-3">
          Recent Activity
        </div>
        <EmptyState
          title="No recent activity"
          description="Your recent scans and swaps will appear here"
        />
      </section>
    </div>
  );
}
