import type { Metadata } from 'next';
import { Card, CardContent, CardHeader, CardTitle, Badge, Banner, CodeBlock, PageHeader } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Developers',
  robots: { index: false, follow: false },
};

const FEATURE_IDS = [
  'terminal.liquidity_depth',
  'terminal.holder_bubblemap',
  'terminal.whale_feed',
  'analysis.deep_report',
  'ai.deep_research',
  'chart.advanced_indicators',
];

const CONSUME_REQUEST = `POST /api/trial/consume
Content-Type: application/json

{
  "feature": "ai.deep_research",
  "resourceKey": "<token-address-or-global>"
}`;

const CONSUME_RESPONSE = `{
  "allowed": true,
  "mode": "trial",
  "remaining": 1,
  "grant": "...",
  "grantExpiresAt": 1710000000000
}`;

const GRANT_PAYLOAD = `{
  "sub": "<visitor-id>",
  "feature": "<feature-id>",
  "resourceKey": "<resource>",
  "exp": 1710000000
}`;

const STATUS_RESPONSE = `{
  "features": {
    "ai.deep_research": { "remaining": 2, "total": 2 }
  },
  "aiQuota": {
    "remaining": 8,
    "limit": 10,
    "resetAt": 1710028800000
  }
}`;

export default function DevelopersPage() {
  return (
    <div className="max-w-[760px] space-y-6">
      <PageHeader
        title="Developer Reference"
        subtitle="Trial engine, quota system, and feature IDs"
        actions={<Badge variant="info" size="sm">Internal</Badge>}
      />

      <Banner variant="info">
        This page documents internal APIs for development and testing. It is not publicly indexed.
      </Banner>

      {/* Trial Engine */}
      <Card>
        <CardHeader>
          <CardTitle>Trial Engine — /api/trial/consume</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p className="text-gh-muted">
            The trial engine grants time-limited access to premium features for unauthenticated
            visitors. Each feature has a fixed lifetime trial allowance per visitor identity.
          </p>
          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-gh-muted">Request</div>
            <CodeBlock code={CONSUME_REQUEST} copyLabel="Copy request" />
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-gh-muted">Response</div>
            <CodeBlock code={CONSUME_RESPONSE} copyLabel="Copy response" />
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-gh-muted">Grant token payload (JWT HS256)</div>
            <CodeBlock code={GRANT_PAYLOAD} copyLabel="Copy grant format" />
            <p className="mt-2 text-xs text-gh-muted">
              Secret: <code className="font-mono">TRIAL_GRANT_SECRET</code> env var.
              Never decode grants client-side for access decisions.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Feature IDs */}
      <Card>
        <CardHeader>
          <CardTitle>Premium Feature IDs</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-3 text-sm text-gh-muted">
            Use these IDs with the TrialGate component or /api/trial/consume.
          </p>
          <div className="space-y-1">
            {FEATURE_IDS.map((id) => (
              <div key={id} className="flex items-center gap-2 rounded-sm border border-gh-border-subtle bg-gh-surface px-3 py-1.5">
                <code className="font-mono text-xs text-accent">{id}</code>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* AI / MCP Quota */}
      <Card>
        <CardHeader>
          <CardTitle>AI / MCP Daily Quota — /api/trial/status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-gh-muted">
          <p>
            AI analysis and MCP tool calls share a daily quota ledger per visitor IP or wallet.
            Quotas reset at UTC midnight. Stored in Upstash Redis (or in-memory for local dev).
          </p>
          <CodeBlock code={`GET /api/trial/status`} copyLabel="Copy endpoint" />
          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-gh-muted">Response</div>
            <CodeBlock code={STATUS_RESPONSE} copyLabel="Copy response" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
