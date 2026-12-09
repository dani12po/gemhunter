import { PageHeader, Card, CardContent, Banner } from '@/components/ui';

export default function DefiPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="DeFi Intelligence"
        subtitle="Protocol TVL, pools, and yield data"
      />
      <Card>
        <CardContent className="p-6">
          <Banner variant="info">
            DeFi Intelligence — Planned. This section will include protocol TVL, liquidity pool
            analytics, yield data (separating advertised APY from estimated realized returns), and
            protocol risk exposure. No data sources are connected yet.
          </Banner>
        </CardContent>
      </Card>
    </div>
  );
}
