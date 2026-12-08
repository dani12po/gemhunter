import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Developer API — Gem Hunter',
  description:
    'Gem Hunter MCP API documentation. Connect AI agents to token scanner data via plain HTTP/JSON.',
  alternates: { canonical: 'https://gemhunter.app/developers' },
  robots: { index: true, follow: true },
};

const PLAN_LIMITS = [
  { plan: 'Free', mcpPerDay: 10, aiPerDay: 3 },
  { plan: 'Starter', mcpPerDay: 100, aiPerDay: 20 },
  { plan: 'Pro', mcpPerDay: 1000, aiPerDay: 100 },
  { plan: 'Elite', mcpPerDay: 5000, aiPerDay: 400 },
];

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

const CURL_EXAMPLE = `# 1. Get a sign-in challenge
curl "https://your-domain/api/auth/challenge?wallet=YOUR_WALLET"

# 2. Submit signed message to get a proof token
curl -X POST https://your-domain/api/auth/session \\
  -H "Content-Type: application/json" \\
  -d '{
    "wallet": "YOUR_WALLET",
    "signature": "<Base64_Ed25519_signature>",
    "challengeToken": "<token_from_step_1>"
  }'

# 3. Call a tool
curl -X POST https://your-domain/api/mcp/call \\
  -H "Content-Type: application/json" \\
  -d '{
    "tool": "tokens.get_details",
    "params": { "address": "So11111111111111111111111111111111111111112" },
    "token": "<proof_from_step_2>"
  }'`;

const FETCH_EXAMPLE = `// 1. Get challenge
const challengeRes = await fetch(\`/api/auth/challenge?wallet=\${publicKey.toBase58()}\`);
const { message, challengeToken } = await challengeRes.json();

// 2. Sign with wallet adapter
const msgBytes = new TextEncoder().encode(message);
const { signature } = await signMessage(msgBytes);
const signatureBase64 = Buffer.from(signature).toString('base64');

// 3. Get proof token
const sessionRes = await fetch('/api/auth/session', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ wallet: publicKey.toBase58(), signature: signatureBase64, challengeToken }),
});
const { proof } = await sessionRes.json();

// 4. Call a tool
const res = await fetch('/api/mcp/call', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tool: 'tokens.get_details',
    params: { address: 'So11111111111111111111111111111111111111112' },
    token: proof,
  }),
});
const { data } = await res.json();`;

function CodeBlock({ code }: { code: string }) {
  return (
    <pre
      className="rounded-lg p-4 text-xs overflow-x-auto"
      style={{ backgroundColor: 'var(--gh-card)', color: 'var(--gh-muted)' }}
    >
      <code>{code}</code>
    </pre>
  );
}

function SectionCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-lg border p-6 ${className ?? ''}`}
      style={{
        backgroundColor: 'var(--gh-card)',
        borderColor: 'var(--gh-border-subtle)',
      }}
    >
      {children}
    </div>
  );
}

export default function DeveloperPage() {
  return (
    <main id="main-content" className="max-w-[1000px] mx-auto px-4 md:px-6 py-16 space-y-10">
      {/* Hero */}
      <section>
        <h1 className="text-3xl font-bold text-gh-text mb-3">Developer &amp; MCP API</h1>
        <p className="text-gh-muted max-w-2xl leading-relaxed">
          Connect your AI agents to Gem Hunter data via plain HTTP/JSON. No SDK required — a
          standard{' '}
          <code
            className="text-xs rounded px-1"
            style={{ backgroundColor: 'var(--gh-raised)', color: 'var(--gh-amber)' }}
          >
            fetch()
          </code>{' '}
          call is all you need.
        </p>
      </section>

      {/* Authentication */}
      <SectionCard>
        <h2 className="text-xl font-semibold text-gh-text mb-4">Authentication</h2>
        <ol className="list-decimal list-inside space-y-3 text-sm text-gh-muted mb-5">
          <li>
            <strong className="text-gh-text">Get a challenge</strong> — call{' '}
            <code
              className="text-xs rounded px-1"
              style={{ backgroundColor: 'var(--gh-raised)', color: 'var(--gh-amber)' }}
            >
              GET /api/auth/challenge?wallet=YOUR_WALLET
            </code>{' '}
            for a 120-second sign-in challenge.
          </li>
          <li>
            <strong className="text-gh-text">Sign the message</strong> — sign the{' '}
            <code
              className="text-xs rounded px-1"
              style={{ backgroundColor: 'var(--gh-raised)', color: 'var(--gh-amber)' }}
            >
              message
            </code>{' '}
            field with your wallet (Ed25519).
          </li>
          <li>
            <strong className="text-gh-text">Get a proof token</strong> — submit{' '}
            <code
              className="text-xs rounded px-1"
              style={{ backgroundColor: 'var(--gh-raised)', color: 'var(--gh-amber)' }}
            >
              POST /api/auth/session
            </code>{' '}
            with your wallet, signature, and challenge token to receive a 5-minute proof.
          </li>
          <li>
            <strong className="text-gh-text">Call tools</strong> — include the proof as the{' '}
            <code
              className="text-xs rounded px-1"
              style={{ backgroundColor: 'var(--gh-raised)', color: 'var(--gh-amber)' }}
            >
              token
            </code>{' '}
            field in every{' '}
            <code
              className="text-xs rounded px-1"
              style={{ backgroundColor: 'var(--gh-raised)', color: 'var(--gh-amber)' }}
            >
              POST /api/mcp/call
            </code>{' '}
            request.
          </li>
        </ol>
        <p className="text-sm text-gh-subtle">
          Auth tokens expire after 5 minutes. Request a new one before each session. Proof tokens
          are non-renewing — treat them like short-lived passwords.
        </p>
      </SectionCard>

      {/* Plan limits */}
      <SectionCard>
        <h2 className="text-xl font-semibold text-gh-text mb-4">Plan limits</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-left border-b border-gh-border-subtle"
                style={{ color: 'var(--gh-muted)' }}
              >
                <th className="pb-3 pr-6 font-medium">Plan</th>
                <th className="pb-3 pr-6 font-medium">MCP calls/day</th>
                <th className="pb-3 font-medium">AI requests/day</th>
              </tr>
            </thead>
            <tbody>
              {PLAN_LIMITS.map((row) => (
                <tr
                  key={row.plan}
                  className="border-b border-gh-border-subtle last:border-0"
                >
                  <td className="py-2.5 pr-6 font-medium text-gh-text">{row.plan}</td>
                  <td className="py-2.5 pr-6 font-mono tabular-nums" style={{ color: 'var(--gh-muted)' }}>
                    {row.mcpPerDay.toLocaleString()}
                  </td>
                  <td className="py-2.5 font-mono tabular-nums" style={{ color: 'var(--gh-muted)' }}>
                    {row.aiPerDay}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-gh-subtle">
          Quota resets at UTC midnight.{' '}
          <Link href="/pricing" className="hover:underline" style={{ color: 'var(--gh-blue)' }}>
            View plan details →
          </Link>
        </p>
      </SectionCard>

      {/* Code examples */}
      <section>
        <h2 className="text-xl font-semibold text-gh-text mb-5">Code examples</h2>
        <div className="space-y-6">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--gh-subtle)' }}>
              cURL — authentication + tokens.get_details
            </h3>
            <CodeBlock code={CURL_EXAMPLE} />
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--gh-subtle)' }}>
              fetch() — authentication flow
            </h3>
            <CodeBlock code={FETCH_EXAMPLE} />
          </div>
        </div>
      </section>

      {/* Error codes */}
      <SectionCard>
        <h2 className="text-xl font-semibold text-gh-text mb-4">Error codes</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-left border-b border-gh-border-subtle"
                style={{ color: 'var(--gh-muted)' }}
              >
                <th className="pb-3 pr-6 font-medium">Code</th>
                <th className="pb-3 pr-6 font-medium">HTTP</th>
                <th className="pb-3 font-medium">Meaning</th>
              </tr>
            </thead>
            <tbody>
              {ERROR_CODES.map((e) => (
                <tr key={e.code} className="border-b border-gh-border-subtle last:border-0">
                  <td
                    className="py-2.5 pr-6 font-mono text-xs"
                    style={{ color: 'var(--gh-amber)' }}
                  >
                    {e.code}
                  </td>
                  <td className="py-2.5 pr-6 font-mono text-xs" style={{ color: 'var(--gh-muted)' }}>
                    {e.http}
                  </td>
                  <td className="py-2.5 text-sm" style={{ color: 'var(--gh-muted)' }}>
                    {e.meaning}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Security warnings */}
      <SectionCard>
        <h2 className="text-xl font-semibold text-gh-text mb-4">Security notes</h2>
        <ul className="space-y-3 text-sm text-gh-muted">
          <li className="flex items-start gap-2">
            <span style={{ color: 'var(--gh-red)', marginTop: '2px' }}>·</span>
            <span>
              <strong className="text-gh-text">Never share your auth token.</strong> It grants
              access to your quota.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span style={{ color: 'var(--gh-red)', marginTop: '2px' }}>·</span>
            <span>
              <strong className="text-gh-text">Tools cannot sign transactions.</strong> Swap tools
              return unsigned transactions only. You must sign using your wallet.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span style={{ color: 'var(--gh-amber)', marginTop: '2px' }}>·</span>
            <span>
              <strong className="text-gh-text">Auth tokens expire in 5 minutes.</strong> Request a
              new one before each session.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span style={{ color: 'var(--gh-amber)', marginTop: '2px' }}>·</span>
            <span>
              <strong className="text-gh-text">EVM swap is not supported.</strong> Swap tools work
              on Solana only. EVM is planned.
            </span>
          </li>
        </ul>
      </SectionCard>

      {/* Full docs link */}
      <p className="text-sm text-gh-muted">
        Full API reference:{' '}
        <code
          className="text-xs rounded px-1"
          style={{ backgroundColor: 'var(--gh-raised)', color: 'var(--gh-amber)' }}
        >
          docs/MCP_API.md
        </code>{' '}
        in the repository.
      </p>
    </main>
  );
}
