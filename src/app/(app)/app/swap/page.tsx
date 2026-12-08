import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Swap',
  robots: { index: false, follow: false },
};

// Full swap page — the Quick Swap modal (available from the topbar) covers
// the primary swap use case. A dedicated full-page swap view will be built
// in phase 07 (TRADING_PAGES).
export default function SwapPage() {
  return (
    <div>
      <h1 className="text-gh-text text-xl font-bold mb-4">Swap</h1>
      <EmptyState
        title="Use Quick Swap"
        description="Click the Quick Swap button in the top bar to swap tokens. A full swap page is coming in phase 07."
      />
    </div>
  );
}
