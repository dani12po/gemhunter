import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Badge, Card, CardContent, CardHeader, CardTitle, CodeBlock } from '@/components/ui';
import { DEVELOPERS_CONTENT as C, CURL_EXAMPLE, TS_EXAMPLE } from '@/content/developers';
import { MCP_CATALOGUE } from '@/lib/mcp/catalogue';
import { AI_DAILY_QUOTAS, MCP_DAILY_QUOTAS } from '@/lib/quota-limits';
import { CHALLENGE_TTL_SECONDS } from '@/lib/security/challenge';
import type { AiPlan } from '@/lib/ai/types';

export const metadata: Metadata = {
  title: 'Developer API — Gem Hunter',
  description:
    'Gem Hunter MCP API documentation. Connect AI agents to token scanner data via plain HTTP/JSON.',
  alternates: { canonical: 'https://gemhunter.app/developers' },
  robots: { index: true, follow: true },
};

const PLAN_ORDER: AiPlan[] = ['free', 'starter', 'pro', 'elite'];

const ERROR_CODES = [
  { code: 'AUTH_REQUIRED', http: 401, meaning: 'No token provided' },
  { code: 'AUTH_INVALID', http: 401, meaning: 'Token invalid or expired' },
  { code: 'PLAN_REQUIRED', http: 403, meaning: 'Tool requires a higher plan' },
  { code: 'QUOTA_EXCEEDED', http: 429, meaning: 'Daily MCP quota exhausted' },
  { code: 'TOOL_NOT_FOUND', http: 404, meaning: 'Tool name not in catalogue' },
  { code: 'NOT_SUPPORTED', http: 501, meaning: 'Tool defined but not implemented' },
  { code: 'INVALID_PARAMS', http: 400, meaning: 'Input validation failed' },
  { code: 'UPSTREAM_ERROR', http: 502, meaning: 'External data source failed' },
  { code: 'RATE_LIMITED', http: 429, meaning: 'Per-IP or per-wallet rate limit hit' },
  { code: 'INTERNAL_ERROR', http: 500, meaning: 'Unexpected server error' },
];

const SECTIONS = [
  { id: 'overview', label: C.navOverview },
  { id: 'authentication', label: C.navAuthentication },
  { id: 'rate-limits', label: C.navRateLimits },
  { id: 'tools', label: C.navTools },
  { id: 'errors', label: C.navErrors },
  { id: 'changelog', label: C.navChangelog },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-6">
      <h2 id={`${id}-heading`} className="mb-4 text-xl font-semibold text-gh-text">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Code({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-sm bg-gh-raised px-1 font-mono text-xs text-gh-amber">
      {children}
    </code>
  );
}

export default function DeveloperPage() {
  return (
    <main
      id="main-content"
      className="mx-auto max-w-[1200px] px-4 py-16 md:px-6"
    >
      <div className="mb-10">
        <h1 className="mb-3 text-3xl font-bold text-gh-text">{C.pageTitle}</h1>
        <p className="max-w-2xl leading-relaxed text-gh-muted">{C.pageSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[220px_1fr]">
        {/* Sticky nav */}
        <nav
          aria-label="Developer documentation"
          className="hidden self-start lg:sticky lg:top-6 lg:block"
        >
          <ul className="space-y-1 border-l border-gh-border-subtle pl-3">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="block rounded-sm px-2 py-1 text-sm text-gh-muted transition-colors hover:bg-gh-card-hover hover:text-gh-text"
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Content */}
        <div className="space-y-12">
          {/* Overview */}
          <Section id="overview" title={C.navOverview}>
            <Card>
              <CardContent>
                <p className="mb-4 text-sm leading-relaxed text-gh-muted">
                  {C.overviewBody}
                </p>
                <ul className="space-y-2 text-sm text-gh-muted">
                  <li>
                    Base endpoints: <Code>POST /api/mcp/call</Code>,{' '}
                    <Code>GET /api/mcp/tools</Code>
                  </li>
                  <li>
                    Auth endpoints: <Code>GET /api/auth/challenge</Code>,{' '}
                    <Code>POST /api/auth/session</Code>
                  </li>
                  <li>
                    Read-only plan display: <Code>GET /api/subscription/verify?wallet=…</Code>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </Section>

          {/* Authentication */}
          <Section id="authentication" title={C.navAuthentication}>
            <Card>
              <CardContent className="space-y-4">
                <ol className="list-inside list-decimal space-y-3 text-sm text-gh-muted">
                  <li>
                    <strong className="text-gh-text">{C.authStep1}</strong> —{' '}
                    <Code>GET /api/auth/challenge?wallet=YOUR_WALLET</Code>.{' '}
                    {C.authNoteChallengeTtl(CHALLENGE_TTL_SECONDS)}
                  </li>
                  <li>
                    <strong className="text-gh-text">{C.authStep2}</strong> — sign the{' '}
                    <Code>message</Code> with your wallet. {C.authSignatureFormat}
                  </li>
                  <li>
                    <strong className="text-gh-text">{C.authStep3}</strong> —{' '}
                    <Code>POST /api/auth/session</Code> returns a 5-minute proof bound to your
                    wallet.
                  </li>
                  <li>
                    <strong className="text-gh-text">{C.authStep4}</strong> — include the proof as
                    the <Code>token</Code> field in every <Code>POST /api/mcp/call</Code>.
                  </li>
                </ol>
                <p className="text-sm text-gh-subtle">{C.authNoteProofTtl}</p>
              </CardContent>
            </Card>

            <div className="mt-6 space-y-6">
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gh-muted">
                  cURL — challenge → session → tool call
                </h3>
                <CodeBlock code={CURL_EXAMPLE} copyLabel="Copy cURL example" />
              </div>
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gh-muted">
                  TypeScript — full browser flow
                </h3>
                <CodeBlock code={TS_EXAMPLE} copyLabel="Copy TypeScript example" />
              </div>
            </div>
          </Section>

          {/* Rate limits & quota */}
          <Section id="rate-limits" title={C.navRateLimits}>
            <Card>
              <CardContent>
                <p className="mb-4 text-sm text-gh-muted">
                  Daily quotas reset at UTC midnight. Numbers below come from the server quota
                  constants — the same values the gateway enforces.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gh-border-subtle text-left text-gh-muted">
                        <th className="pb-3 pr-6 font-medium">Plan</th>
                        <th className="pb-3 pr-6 font-medium">MCP calls/day</th>
                        <th className="pb-3 font-medium">AI requests/day</th>
                      </tr>
                    </thead>
                    <tbody>
                      {PLAN_ORDER.map((plan) => (
                        <tr
                          key={plan}
                          className="border-b border-gh-border-subtle last:border-0"
                        >
                          <td className="py-2.5 pr-6 font-medium capitalize text-gh-text">
                            {plan}
                          </td>
                          <td className="py-2.5 pr-6 font-mono tabular-nums text-gh-text">
                            {new Intl.NumberFormat('en-US').format(MCP_DAILY_QUOTAS[plan])}
                          </td>
                          <td className="py-2.5 font-mono tabular-nums text-gh-text">
                            {AI_DAILY_QUOTAS[plan]}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-xs text-gh-subtle">
                  Per-tool costs vary (see the catalogue below). Auth endpoints are limited to 10
                  requests/minute per IP.{' '}
                  <Link href="/pricing" className="text-info hover:underline">
                    View plan details →
                  </Link>
                </p>
              </CardContent>
            </Card>
          </Section>

          {/* Tools catalogue */}
          <Section id="tools" title={C.navTools}>
            <p className="mb-4 text-sm text-gh-muted">
              All {MCP_CATALOGUE.length} tools defined in the gateway catalogue. “Stub” tools are
              specified but return <Code>NOT_SUPPORTED</Code> until implemented.
            </p>
            <div className="overflow-x-auto rounded-lg border border-gh-border-subtle">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gh-border-subtle bg-gh-surface text-left text-gh-muted">
                    <th className="px-4 py-3 font-medium">Tool</th>
                    <th className="px-4 py-3 font-medium">Description</th>
                    <th className="px-4 py-3 font-medium">Min plan</th>
                    <th className="px-4 py-3 font-medium">Quota cost</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {MCP_CATALOGUE.map((tool) => (
                    <tr
                      key={tool.name}
                      className="border-b border-gh-border-subtle last:border-0 hover:bg-gh-card-hover"
                    >
                      <td className="px-4 py-2.5 font-mono text-xs text-gh-amber">
                        {tool.name}
                      </td>
                      <td className="max-w-72 px-4 py-2.5 text-gh-muted">{tool.description}</td>
                      <td className="px-4 py-2.5 capitalize text-gh-text">{tool.minPlan}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-gh-text">
                        {tool.quotaCost}
                      </td>
                      <td className="px-4 py-2.5">
                        {tool.supported ? (
                          <Badge variant="positive" size="sm">
                            Supported
                          </Badge>
                        ) : (
                          <Badge variant="neutral" size="sm">
                            Stub
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {/* Errors */}
          <Section id="errors" title={C.navErrors}>
            <div className="overflow-x-auto rounded-lg border border-gh-border-subtle">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gh-border-subtle bg-gh-surface text-left text-gh-muted">
                    <th className="px-4 py-3 font-medium">Code</th>
                    <th className="px-4 py-3 font-medium">HTTP</th>
                    <th className="px-4 py-3 font-medium">Meaning</th>
                  </tr>
                </thead>
                <tbody>
                  {ERROR_CODES.map((e) => (
                    <tr
                      key={e.code}
                      className="border-b border-gh-border-subtle last:border-0 hover:bg-gh-card-hover"
                    >
                      <td className="px-4 py-2.5 font-mono text-xs text-gh-amber">{e.code}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-gh-text">{e.http}</td>
                      <td className="px-4 py-2.5 text-gh-muted">{e.meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {/* Changelog */}
          <Section id="changelog" title={C.navChangelog}>
            <Card>
              <CardHeader>
                <CardTitle>API changelog</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-gh-muted">
                  <li>
                    <strong className="text-gh-text">Current</strong> — challenge → sign → session
                    auth (Ed25519 wallet-bound proofs, 5-minute TTL). The legacy{' '}
                    <Code>/api/mcp/auth/nonce</Code> endpoint is deprecated and returns a
                    <Code>Deprecation</Code> header.
                  </li>
                  <li>
                    Full reference: <Code>docs/MCP_API.md</Code> in the repository. Breaking
                    changes will be announced there.
                  </li>
                </ul>
              </CardContent>
            </Card>
          </Section>
        </div>
      </div>
    </main>
  );
}
