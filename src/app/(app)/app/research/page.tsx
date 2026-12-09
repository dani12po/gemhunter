import { PageHeader, Card, CardContent, Banner } from '@/components/ui';

export default function ResearchPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Research &amp; News"
        subtitle="News aggregation and project dossiers"
      />
      <Card>
        <CardContent className="p-6">
          <Banner variant="info">
            Research &amp; News — Planned. This section will aggregate news with source URL,
            publisher, and publication date. It will include narrative tracking, project research
            dossiers, and story clustering. Articles will be labelled as reported facts, analysis,
            or opinion. No data sources are connected yet.
          </Banner>
        </CardContent>
      </Card>
    </div>
  );
}
