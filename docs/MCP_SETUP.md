# MCP Setup — Connecting AI Agents

GEM HUNTER exposes its data to external AI agents over the MCP (Model Context Protocol) gateway: plain HTTP/JSON, no `@modelcontextprotocol/sdk` required. Base: any client with `fetch()`.

**Explicit boundary: an AI agent can never bypass wallet confirmation and can never spend funds autonomously.** The gateway only returns data and *prepared* (unsigned) transactions; signing and broadcasting happen exclusively in the user's wallet. No tool signs, sends, or approves anything.

## Authentication

### Primary flow: entitlement proof

1. `GET /api/subscription/verify?wallet=<YOUR_WALLET>` → returns `{ plan, expiryTs, isActive, source, proof }`.
2. Pass the `proof` value as the `token` field of every `/api/mcp/call` request.
3. Token TTL: 5 minutes (HMAC-signed with `SUBSCRIPTION_VERIFIER_SECRET`). Re-verify per session. Never share tokens.

### Nonce flow (documented for extension)

`GET /api/mcp/auth/nonce?wallet=<address>` → `{ nonce, expiresAt, ttl, message }`. Sign the nonce with your wallet to authenticate. This flow is documented for future extension; the current call route consumes the entitlement proof directly.

## Calling a tool

```json
POST /api/mcp/call
{
  "tool": "tokens.get_details",
  "params": { "address": "So11111111111111111111111111111111111111112" },
  "token": "<proof>",
  "walletAddress": "<your base58 wallet>"
}
```

Every response is `McpResponse`: `{ tool, success, data | error, metadata: { requestId, timestamp, quotaRemaining, quotaResetAt } }`. Params are capped at 10 KB serialized. Full schemas and error codes: [API_REFERENCE.md](API_REFERENCE.md) and [MCP_API.md](MCP_API.md).

## Tool catalogue

14 tools are supported; 6 are stubs returning `NOT_SUPPORTED`. Summary (min plan / quota cost):

- free: `chains.list_supported` (1), `tokens.search` (2), `tokens.get_details` (2), `tokens.get_risk_report` (5), `scanner.get_new_pairs` (3), `subscription.get_entitlement` (1), `subscription.get_quota` (1)
- starter: `tokens.compare` (10), `wallet.get_public_balances` (3), `wallet.get_public_activity` (5), `scanner.create_filter_preview` (5)
- pro: `swap.get_quote` (5), `swap.simulate` (10), `swap.prepare_transaction` (15)
- stubs (elite/other): `market.get_overview`, `smart_money.get_signals`, `portfolio.get_public_snapshot`, `bridge.get_quote`, `bridge.simulate`, `alerts.validate_rule`

Live catalogue: `GET /api/mcp/tools` (public, no auth).

## Plan quotas

Daily MCP limits, reset at UTC midnight: free 10 · starter 100 · pro 1,000 · elite 5,000. Rate limits: 60 req/min per wallet, 100 req/min per IP.

## Safe agent examples

**1. Find newly created pools meeting a liquidity threshold**

```
Ask the agent: "Use scanner.get_new_pairs with limit 20, then list only the
pairs whose liquidity is above $5,000, with age and liquidity for each."
```

**2. Compare risk evidence for two tokens**

```
"Use tokens.get_risk_report for <mintA> and <mintB>. Compare mint/freeze
authority status and top-10 holder concentration, and state which token has
more high-severity findings."
```

**3. Prepare (not sign) a swap quote**

```
"Use swap.get_quote with inputMint <SOL>, outputMint <USDC>, inputAmountRaw
1000000000, slippageBps 50. Show the expected output and price impact. Do
not sign or send anything."
```

**4. Summarize a public wallet's on-chain activity**

```
"Use wallet.get_public_activity and wallet.get_public_balances for
<wallet_address>, then summarize the token balances and recent activity.
Public data only."
```

## Supported clients

Any HTTP-capable agent framework (custom scripts, agent runners that can POST JSON). Full MCP SDK transport (stdio/SSE) is out of scope for this release. All on-chain strings returned to agents are sanitized against prompt injection before leaving the gateway.
