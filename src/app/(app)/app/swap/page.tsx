import type { Metadata } from 'next';
import { Card, PageHeader } from '@/components/ui';
import { TRADE_CONTENT as C } from '@/content/trade';
import SwapUI from '@/components/swap/SwapUI';

export const metadata: Metadata = {
  title: 'Swap',
  robots: { index: false, follow: false },
};

export default function SwapPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={C.swapTitle} subtitle={C.swapSubtitle} />
      <Card className="p-4">
        <SwapUI />
      </Card>
    </div>
  );
}
