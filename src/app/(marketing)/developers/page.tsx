'use client';

import { useEffect, useState } from 'react';
import { useWallet, ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { getRpcEndpoint, IS_MAINNET } from '@/lib/network/defaults';
import { WalletAdapterNetwork } from '@solana/wallet-adapter-base';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom';
import { SolflareWalletAdapter } from '@solana/wallet-adapter-solflare';
import { Card } from '@/components/ui';
import { EmptyState } from '@/components/ui';
import { Skeleton } from '@/components/ui';
import { Button } from '@/components/ui';
import { Badge } from '@/components/ui';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ToolEntry {
  name: string;
  description: string;
  riskClass: string;
  minPlan: string;
  quotaCost: number;
  timeoutMs: number;
  sideEffects: boolean;
  supported: boolean;
}

// ─── Plan badge colors ────────────────────────────────────────────────────────

const PLAN_COLORS: Record<string, string> = {
  free: 'bg-gray-700 text-gray-200',
  starter: 'bg-blue-700 text-blue-100',
  pro: 'bg-amber-700 text-amber-100',
  elite: 'bg-purple-700 text-purple-100',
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
  { code: 'PLAN_REQUIRED', http: 403, meaning: 'Tool requires a higher subscription plan' },
  { code: 'QUOTA_EXCEEDED', http: 429, meaning: 'Daily MCP quota exhausted' },
  { code: 'TOOL_NOT_FOUND', http: 404, meaning: 'Tool name not in catalogue' },
  { code: 'NOT_SUPPORTED', http: 501, meaning: 'Tool defined but not yet implemented' },
  { code: 'INVALID_PARAMS', http: 400, meaning: 'Input parameter validation failed' },
  { code: 'UPSTREAM_ERROR', http: 502, meaning: 'External data source failed or timed out' },
  { code: 'RATE_LIMITED', http: 429, meaning: 'Per-IP or per-wallet rate limit exceeded' },
  { code: 'INTERNAL_ERROR', http: 500, meaning: 'Unexpected server error' },
];

// ─── Code snippet helpers ─────────────────────────────────────────────────────

const CURL_EXAMPLE = `# 1. Get a sign-in challenge
curl "https://your-domain/api/auth/challenge?wallet=YOUR_WALLET"
# Returns: { message, challengeToken, expiresAt, ttl: 120 }

# 2. Sign the message with your wallet (example uses a local keypair for testing)
# In production: use your wallet adapter's signMessage()

# 3. Submit signature to get a proof token
curl -X POST https://your-domain/api/auth/session \\
  -H "Content-Type: application/json" \\
  -d '{
    "wallet": "YOUR_WALLET",
    "signature": "<Base64_encoded_Ed25519_signature>",
    "challengeToken": "<challengeToken_from_step_1>"
  }'
# Returns: { proof: "...", plan: "pro", isActive: true, expiresIn: 300 }

# 4. Call a tool
curl -X POST https://your-domain/api/mcp/call \\
  -H "Content-Type: application/json" \\
  -d '{
    "tool": "tokens.get_details",
    "params": { "address": "So11111111111111111111111111111111111111112" },
    "token": "<proof_from_step_3>"
  }'`;

const FETCH_EXAMPLE = `// 1. Get challenge
const challengeRes = await fetch(\`/api/auth/challenge?wallet=\${publicKey.toBase58()}\`);
const { message, challengeToken } = await challengeRes.json();

// 2. Sign message with wallet adapter
const msgBytes = new TextEncoder().encode(message);
const { signature } = await signMessage(msgBytes);
const signatureBase64 = Buffer.from(signature).toString('base64');

// 3. Get proof token
const sessionRes = await fetch('/api/auth/session', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    wallet: publicKey.toBase58(),
    signature: signatureBase64,
    challengeToken,
  }),
});
const { proof } = await sessionRes.json();

// 4. Call a tool (token from session, not from body)
const res = await fetch('/api/mcp/call', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tool: 'tokens.get_details',
    params: { address: 'So11111111111111111111111111111111111111112' },
    token: proof,
  }),
});
const { data, metadata } = await res.json();`;

const SWAP_QUOTE_EXAMPLE = `// swap.get_quote — requires pro plan
// (assume proof is already obtained via challenge → sign → session)
await fetch('/api/mcp/call', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tool: 'swap.get_quote',
    params: {
      inputMint:  'So11111111111111111111111111111111111111112',
      outputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      inputAmountRaw: '1000000000',
      slippageBps: 50,
    },
    token: proof,
  }),
});`;

// ─── Page component ───────────────────────────────────────────────────────────

function DeveloperPageInner() {
  const { publicKey, connected } = useWallet();
  const [tools, setTools] = useState<ToolEntry[]>([]);
  const [toolsLoading, setToolsLoading] = useState(true);
  const [proof, setProof] = useState<string | null>(null);
  const [tokenLoading, setTokenLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setToolsLoading(true);
    fetch('/api/mcp/tools')
      .then((r) => r.json())
      .then((d: { tools: ToolEntry[] }) => setTools(d.tools ?? []))
      .catch(() => setTools([]))
      .finally(() => setToolsLoading(false));
  }, []);

  async function fetchToken() {
    if (!publicKey) return;
    setTokenLoading(true);
    try {
      // Challenge → (sign) → session flow — wallet signMessage not available here without adapter
      // Show guidance instead of the old verify call
      const res = await fetch(`/api/subscription/verify?wallet=${publicKey.toBase58()}`);
      const data = (await res.json()) as { plan?: string; isActive?: boolean };
      // proof is no longer returned from /api/subscription/verify (GH-S02 fix)
      // The developer page shows plan info only; a full sign-in requires signMessage from wallet adapter
      setProof(`plan:${data.plan ?? 'free'} (connect via wallet adapter to get full proof)`);
    } catch {
      setProof(null);
    } finally {
      setTokenLoading(false);
    }
  }

  async function copyProof() {
    if (!proof) return;
    await navigator.clipboard.writeText(proof);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <main className="min-h-screen bg-gem-bg text-gem-text px-4 py-10">
      <div className="max-w-5xl mx-auto space-y-10">
        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <section>
          <h1 className="text-3xl font-bold text-gem-amber mb-2">Developer &amp; MCP API</h1>
          <p className="text-gem-muted max-w-2xl">
            Connect your AI agents to GEM HUNTER data via a plain HTTP/JSON protocol. No SDK
            required — a standard <code className="text-gem-amber">fetch()</code> call is all you
            need.
          </p>
        </section>

        {/* ── Auth Panel ───────────────────────────────────────────────── */}
        <Card>
          <h2 className="text-xl font-semibold mb-4">Authentication</h2>
          <ol className="list-decimal list-inside space-y-3 text-sm text-gem-muted mb-6">
            <li>
              <span className="text-gem-text font-medium">Get a challenge</span> — call{' '}
              <code className="text-gem-amber">GET /api/auth/challenge?wallet=YOUR_WALLET</code> to
              receive a 120-second sign-in challenge.
            </li>
            <li>
              <span className="text-gem-text font-medium">Sign the message</span> — sign the{' '}
              <code className="text-gem-amber">message</code> field with your wallet (Ed25519).
            </li>
            <li>
              <span className="text-gem-text font-medium">Get a proof token</span> — submit{' '}
              <code className="text-gem-amber">POST /api/auth/session</code> with your wallet,
              signature, and challenge token to receive a 5-minute proof.
            </li>
            <li>
              <span className="text-gem-text font-medium">Call tools</span> — include the proof as
              the <code className="text-gem-amber">token</code> field in every{' '}
              <code className="text-gem-amber">POST /api/mcp/call</code> request.
            </li>
          </ol>

          {connected && publicKey ? (
            <div className="space-y-3">
              <Button onClick={fetchToken} disabled={tokenLoading} variant="secondary" aria-label="Get entitlement token">
                {tokenLoading ? 'Fetching...' : 'Get Entitlement Token'}
              </Button>
              {proof && (
                <div className="bg-gem-card-alt rounded p-3 font-mono text-xs break-all">
                  <span className="text-gem-muted">Token: </span>
                  <span className="text-gem-amber">{proof.slice(0, 60)}…</span>
                  <button
                    onClick={copyProof}
                    className="ml-3 text-gem-muted hover:text-gem-text transition-colors"
                  >
                    {copied ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <EmptyState
              title="Connect your wallet"
              description="Connect your wallet to generate an MCP token."
            />
          )}
        </Card>

        {/* ── Tool Catalogue ───────────────────────────────────────────── */}
        <Card>
          <h2 className="text-xl font-semibold mb-4">Tool Catalogue</h2>
          {toolsLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gem-muted border-b border-gem-border">
                    <th className="pb-2 pr-4">Tool</th>
                    <th className="pb-2 pr-4">Description</th>
                    <th className="pb-2 pr-4">Min Plan</th>
                    <th className="pb-2 pr-4">Quota Cost</th>
                    <th className="pb-2 pr-4">Risk</th>
                    <th className="pb-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {tools.map((t) => (
                    <tr
                      key={t.name}
                      className="border-b border-gem-border/40 hover:bg-gem-card-alt/30"
                    >
                      <td className="py-2 pr-4 font-mono text-xs text-gem-amber whitespace-nowrap">
                        {t.name}
                      </td>
                      <td className="py-2 pr-4 text-gem-muted max-w-xs">{t.description}</td>
                      <td className="py-2 pr-4">
                        <span
                          className={`text-xs px-2 py-0.5 rounded font-medium ${PLAN_COLORS[t.minPlan] ?? ''}`}
                        >
                          {t.minPlan}
                        </span>
                      </td>
                      <td className="py-2 pr-4 text-center">{t.quotaCost}</td>
                      <td className="py-2 pr-4 text-xs text-gem-muted">{t.riskClass}</td>
                      <td className="py-2">
                        <Badge variant={t.supported ? 'positive' : 'warning'}>
                          {t.supported ? 'Live' : 'Stub'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* ── Plan Limits ──────────────────────────────────────────────── */}
        <Card>
          <h2 className="text-xl font-semibold mb-4">Plan Limits</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gem-muted border-b border-gem-border">
                  <th className="pb-2 pr-6">Plan</th>
                  <th className="pb-2 pr-6">MCP Calls / Day</th>
                  <th className="pb-2">AI Requests / Day</th>
                </tr>
              </thead>
              <tbody>
                {PLAN_LIMITS.map((row) => (
                  <tr key={row.plan} className="border-b border-gem-border/40">
                    <td className="py-2 pr-6 font-medium">{row.plan}</td>
                    <td className="py-2 pr-6">{row.mcpPerDay.toLocaleString()}</td>
                    <td className="py-2">{row.aiPerDay}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-gem-muted">
            Quota resets at UTC midnight.{' '}
            <a href="/app/subscription" className="text-gem-amber hover:underline">
              Upgrade plan →
            </a>
          </p>
        </Card>

        {/* ── Code Examples ────────────────────────────────────────────── */}
        <Card>
          <h2 className="text-xl font-semibold mb-4">Code Examples</h2>

          <h3 className="text-sm font-semibold text-gem-muted uppercase tracking-wider mb-2">
            cURL — tokens.get_details
          </h3>
          <pre className="bg-gem-card-alt rounded p-4 text-xs text-gem-text overflow-x-auto mb-6">
            <code>{CURL_EXAMPLE}</code>
          </pre>

          <h3 className="text-sm font-semibold text-gem-muted uppercase tracking-wider mb-2">
            fetch() — tokens.get_details
          </h3>
          <pre className="bg-gem-card-alt rounded p-4 text-xs text-gem-text overflow-x-auto mb-6">
            <code>{FETCH_EXAMPLE}</code>
          </pre>

          <h3 className="text-sm font-semibold text-gem-muted uppercase tracking-wider mb-2">
            fetch() — swap.get_quote (pro plan required)
          </h3>
          <pre className="bg-gem-card-alt rounded p-4 text-xs text-gem-text overflow-x-auto">
            <code>{SWAP_QUOTE_EXAMPLE}</code>
          </pre>
        </Card>

        {/* ── Security Warnings ────────────────────────────────────────── */}
        <Card>
          <h2 className="text-xl font-semibold mb-4 text-red-400">Security Warnings</h2>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <span className="text-red-400 mt-0.5">⚠</span>
              <span>
                <strong>Never share your auth token.</strong> Treat it like a password — it grants
                access to your quota.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-red-400 mt-0.5">⚠</span>
              <span>
                <strong>Tools cannot sign transactions autonomously.</strong> Swap tools prepare
                unsigned transactions only. You must sign using your wallet.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-red-400 mt-0.5">⚠</span>
              <span>
                <strong>Auth tokens expire in 5 minutes.</strong> Request a new one before each
                session.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-red-400 mt-0.5">⚠</span>
              <span>
                <strong>EVM swap is not supported.</strong> Swap tools work on Solana only.
              </span>
            </li>
          </ul>
        </Card>

        {/* ── Error Codes ──────────────────────────────────────────────── */}
        <Card>
          <h2 className="text-xl font-semibold mb-4">Error Codes</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gem-muted border-b border-gem-border">
                  <th className="pb-2 pr-6">Code</th>
                  <th className="pb-2 pr-6">HTTP</th>
                  <th className="pb-2">Meaning</th>
                </tr>
              </thead>
              <tbody>
                {ERROR_CODES.map((e) => (
                  <tr key={e.code} className="border-b border-gem-border/40">
                    <td className="py-2 pr-6 font-mono text-xs text-gem-amber">{e.code}</td>
                    <td className="py-2 pr-6">{e.http}</td>
                    <td className="py-2 text-gem-muted">{e.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* ── Docs Link ────────────────────────────────────────────────── */}
        <p className="text-sm text-gem-muted">
          Full API reference: <code className="text-gem-amber">docs/MCP_API.md</code>
        </p>
      </div>
    </main>
  );
}

// Wrap with a minimal Solana provider so wallet-dependent auth panel works
// in the marketing layout (which does not include the app-level SolanaProvider).
const _network = IS_MAINNET ? WalletAdapterNetwork.Mainnet : WalletAdapterNetwork.Devnet;
const _endpoint = getRpcEndpoint();
const _wallets = [new PhantomWalletAdapter(), new SolflareWalletAdapter({ network: _network })];

export default function DeveloperPage() {
  return (
    <ConnectionProvider endpoint={_endpoint} config={{ commitment: 'confirmed' }}>
      <WalletProvider wallets={_wallets} autoConnect={false}>
        <WalletModalProvider>
          <DeveloperPageInner />
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
