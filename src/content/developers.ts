/**
 * All UI text + code examples for /developers (R9: English).
 * The curl/TS examples are verified against a local build (see PROMPT-08-REPORT).
 */
export const DEVELOPERS_CONTENT = {
  pageTitle: 'Developer & MCP API',
  pageSubtitle:
    'Connect AI agents to Gem Hunter data via plain HTTP/JSON. No SDK required.',

  navOverview: 'Overview',
  navAuthentication: 'Authentication',
  navRateLimits: 'Rate limits & quota',
  navTools: 'Tools catalogue',
  navErrors: 'Errors',
  navChangelog: 'Changelog',

  overviewBody:
    'The MCP gateway exposes scanner, token, wallet, and swap data as tools callable over HTTP. Every call is verified against a wallet-bound entitlement proof, quota-checked per plan, and sanitized before output. The gateway never signs or broadcasts transactions.',

  // Authentication
  authStep1: 'Get a challenge',
  authStep2: 'Sign the message',
  authStep3: 'Get a proof token',
  authStep4: 'Call tools',
  authNoteChallengeTtl: (ttl: number) => `Challenges expire after ${ttl} seconds.`,
  authNoteProofTtl: 'Proof tokens expire after 5 minutes. Request a new one per session.',
  authSignatureFormat: 'Sign with Ed25519 and encode the signature as Base64 (not hex).',
} as const;

export const CURL_EXAMPLE = `# 1. Get a sign-in challenge (rate limit: 10 req/min per IP)
curl "http://localhost:3000/api/auth/challenge?wallet=YOUR_WALLET_BASE58"

# 2. Submit the Ed25519 signature (Base64) + challenge token
curl -X POST http://localhost:3000/api/auth/session \\
  -H "Content-Type: application/json" \\
  -d '{
    "wallet": "YOUR_WALLET_BASE58",
    "signature": "<BASE64_ED25519_SIGNATURE>",
    "challengeToken": "<challengeToken from step 1>"
  }'

# 3. Call a tool with the 5-minute proof
curl -X POST http://localhost:3000/api/mcp/call \\
  -H "Content-Type: application/json" \\
  -d '{
    "tool": "tokens.get_details",
    "params": { "address": "So11111111111111111111111111111111111111112" },
    "token": "<proof from step 2>"
  }'`;

export const TS_EXAMPLE = `// Full flow in a browser with a Solana wallet adapter
// 1. Get challenge
const challengeRes = await fetch(
  \`/api/auth/challenge?wallet=\${publicKey.toBase58()}\`,
);
const { message, challengeToken } = await challengeRes.json();

// 2. Sign with the wallet (Ed25519, Base64)
const msgBytes = new TextEncoder().encode(message);
const { signature } = await signMessage(msgBytes);
const signatureBase64 = btoa(String.fromCharCode(...signature));

// 3. Exchange for a 5-minute proof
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
