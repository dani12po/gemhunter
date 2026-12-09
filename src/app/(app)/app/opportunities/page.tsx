import { PageHeader, Card, CardContent, Banner } from '@/components/ui';

export default function OpportunitiesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Opportunity Intelligence"
        subtitle="Airdrops, points, and ecosystem campaigns"
      />
      <Card>
        <CardContent className="p-6">
          <Banner variant="info">
            Opportunity Intelligence — Planned. This section will include airdrop tracking,
            ecosystem point programs, and early-stage project campaigns. Each entry will show
            official vs. community-submitted status, eligibility sources, deadlines, and risk
            level. No rewards are promised or guaranteed.
          </Banner>
        </CardContent>
      </Card>
    </div>
  );
}
