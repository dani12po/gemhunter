# GEM HUNTER MCP API Reference

> **Disclaimer:** This is a **custom JSON HTTP gateway**, not an implementation of the official [MCP Streamable HTTP transport specification](https://spec.modelcontextprotocol.io/). It is not compatible with standard MCP clients (Claude Desktop, Cursor, etc.) without custom integration. See [ADR-008](architecture/adr/ADR-008-mcp-protocol-compliance.md) for the full compliance assessment and migration plan.

## 1. Overview

The MCP (Model Context Protocol) gateway exposes GEM HUNTER data as a set of tools that AI agents can call over plain HTTP/JSON.

This is **not** an arbitrary RPC passthrough. The gateway:

- Verifies every request against an HMAC-signed entitlement proof
- Enforces per-plan daily quotas
- Sanitizes all on-chain string fields to prevent prompt injection
- Returns prepared swap transactions only — never signs or broadcasts

No `@modelcontextprotocol/sdk` required. Any HTTP client with `fetch()` works.

**Base URL paths:**

| Endpoint                   | Method | Purpose                                       |
| -------------------------- | ------ | --------------------------------------------- |
| `/api/mcp/call`            | POST   | Invoke a tool                                 |
| `/api/mcp/tools`           | GET    | List all tools (no auth)                      |
| `/api/auth/challenge`      | GET    | Get a sign-in challenge for a wallet          |
| `/api/auth/session`        | POST   | Submit wallet signature → receive proof token |
| `/api/subscription/verify` | GET    | Read-only plan info for UI display            |
| `/api/mcp/auth/nonce`      | GET    | **Deprecated** — use `/api/auth/challenge`    |

---

## 2. Authentication

Authentication requires a wallet signature (Ed25519) so entitlement proofs are cryptographically bound to the wallet. The flow is:

1. **Get a challenge** from the server
2. **Sign** the challenge message with your wallet
3. **Submit** the signature to receive a proof token
4. **Include** the proof in every MCP tool call

### Step 1 — Request a challenge

```
GET /api/auth/challenge?wallet=<YOUR_WALLET_BASE58>

Response:
{
  "message": "GemHunter sign-in\nWallet: <addr>\nNonce: <hex>\nIssued: <iso>\nExpires: <iso>\nDomain: <host>",
  "challengeToken": "<base64url_payload>.<hmac>",
  "expiresAt": 1234567890000,
  "ttl": 120
}
```

Rate limit: 10 requests/minute per IP. Challenge expires in **120 seconds**.

### Step 2 — Sign the message

Sign `message` with your wallet's Ed25519 private key. Encode the signature as **Base64** (not hex).

In a browser with a Solana wallet adapter:

```js
const { signature } = await wallet.signMessage(new TextEncoder().encode(message));
const signatureBase64 = Buffer.from(signature).toString('base64');
```

### Step 3 — Submit the session

```
POST /api/auth/session
Content-Type: application/json

{
  "wallet": "<YOUR_WALLET_BASE58>",
  "signature": "<Base64_encoded_Ed25519_signature>",
  "challengeToken": "<challengeToken_from_step_1>"
}

Response:
{
  "proof": "<wallet_bound_entitlement_proof>",
  "plan": "pro",
  "isActive": true,
  "source": "onchain",
  "expiryTs": 1234567890,
  "expiresIn": 300
}
```

Rate limit: 10 requests/minute per IP. Proof expires in **5 minutes**.

### Step 4 — Include the proof in tool calls

Pass the `proof` as the `token` field (or `Authorization: Bearer <proof>` header).

**Proof TTL: 5 minutes.** Run the full challenge → session flow before each session.

The server reconstructs the canonical message from the challenge token; the client `message` field is ignored. Any tampered challenge token or mismatched signature is rejected with 401 `AUTH_INVALID`.

### GET /api/subscription/verify — read-only UI display

This endpoint returns plan information for display only. It does **not** issue proof tokens.

```
GET /api/subscription/verify?wallet=<address>

Response: { "plan": "pro", "expiryTs": 0, "isActive": true, "source": "onchain" }
```

---

## 3. Calling a Tool

```
POST /api/mcp/call
Content-Type: application/json

{
  "tool": "tokens.get_details",
  "params": {
    "address": "So11111111111111111111111111111111111111112"
  },
  "token": "<proof_from_session>"
}
}
```

### Response shape

Every response conforms to `McpResponse`:

```json
{
  "tool": "tokens.get_details",
  "success": true,
  "data": { ... },
  "metadata": {
    "requestId": "uuid",
    "timestamp": 1234567890000,
    "provenance": "dexscreener",
    "quotaRemaining": 48,
    "quotaResetAt": 1234567890000
  }
}
```

On error, `success` is `false` and `data` is absent:

```json
{
  "tool": "tokens.get_details",
  "success": false,
  "error": {
    "code": "QUOTA_EXCEEDED",
    "message": "Daily MCP quota exceeded",
    "retryAfter": 3600,
    "upgradeUrl": "/subscription"
  },
  "metadata": { ... }
}
```

---

## 4. Tool Catalogue

Fetch the full catalogue: `GET /api/mcp/tools`

| Tool                            | Min Plan | Quota Cost | Description                            | Supported |
| ------------------------------- | -------- | ---------- | -------------------------------------- | --------- |
| `chains.list_supported`         | free     | 1          | List all chains and their capabilities | ✓         |
| `tokens.search`                 | free     | 2          | Search tokens by query                 | ✓         |
| `tokens.get_details`            | free     | 2          | Get metadata + market data for a token | ✓         |
| `tokens.get_risk_report`        | free     | 5          | On-chain risk analysis                 | ✓         |
| `tokens.compare`                | starter  | 10         | Compare up to 5 tokens                 | ✓         |
| `wallet.get_public_balances`    | starter  | 3          | SOL + SPL balances for a wallet        | ✓         |
| `wallet.get_public_activity`    | starter  | 5          | Wallet transaction activity (limited)  | ✓         |
| `scanner.get_new_pairs`         | free     | 3          | Discover new DEX pairs                 | ✓         |
| `scanner.create_filter_preview` | starter  | 5          | Preview custom scanner filters         | ✓         |
| `swap.get_quote`                | pro      | 5          | Jupiter swap quote (Solana only)       | ✓         |
| `swap.simulate`                 | pro      | 10         | Dry-run a swap transaction             | ✓         |
| `swap.prepare_transaction`      | pro      | 15         | Build unsigned swap transaction        | ✓         |
| `subscription.get_entitlement`  | free     | 1          | Current plan for authenticated wallet  | ✓         |
| `subscription.get_quota`        | free     | 1          | MCP + AI quota usage                   | ✓         |
| `market.get_overview`           | starter  | 2          | Market overview                        | stub      |
| `smart_money.get_signals`       | pro      | 10         | Smart money signals                    | stub      |
| `portfolio.get_public_snapshot` | free     | 3          | Portfolio snapshot                     | stub      |
| `bridge.get_quote`              | elite    | 5          | Cross-chain bridge quote               | stub      |
| `bridge.simulate`               | elite    | 10         | Bridge simulation                      | stub      |
| `alerts.validate_rule`          | starter  | 2          | Alert rule validation                  | stub      |

---

## 5. Error Codes

| Code             | HTTP    | Meaning                                  |
| ---------------- | ------- | ---------------------------------------- |
| `AUTH_REQUIRED`  | 401     | No token provided                        |
| `AUTH_INVALID`   | 401     | Token invalid or expired                 |
| `PLAN_REQUIRED`  | 403     | Tool requires a higher subscription plan |
| `QUOTA_EXCEEDED` | 429     | Daily MCP quota exhausted                |
| `TOOL_NOT_FOUND` | 404     | Tool name not in catalogue               |
| `NOT_SUPPORTED`  | 501     | Tool defined but not yet implemented     |
| `INVALID_PARAMS` | 400     | Input parameter validation failed        |
| `UPSTREAM_ERROR` | 502/504 | External data source failed or timed out |
| `RATE_LIMITED`   | 429     | Per-IP or per-wallet rate limit exceeded |
| `INTERNAL_ERROR` | 500     | Unexpected server error                  |

---

## 6. Quota Table

Daily MCP call limits reset at **UTC midnight**.

| Plan    | MCP Calls/Day | AI Requests/Day |
| ------- | ------------- | --------------- |
| Free    | 10            | 3               |
| Starter | 100           | 20              |
| Pro     | 1,000         | 100             |
| Elite   | 5,000         | 400             |

---

## 7. Sample Request/Response

### tokens.get_details

**Request:**

```json
{
  "tool": "tokens.get_details",
  "params": { "address": "So11111111111111111111111111111111111111112" },
  "token": "eyJzdWIiOiJZb3VyV2FsbGV0Li4uIn0.hmac_sig"
}
```

**Response:**

```json
{
  "tool": "tokens.get_details",
  "success": true,
  "data": {
    "metadata": {
      "symbol": "SOL",
      "name": "Wrapped SOL",
      "decimals": 9,
      "source": "dexscreener"
    },
    "market": {
      "priceUsd": "150.00",
      "volume24hUsd": "1200000000",
      "liquidityUsd": "500000000"
    }
  },
  "metadata": {
    "requestId": "uuid",
    "timestamp": 1704067200000,
    "provenance": "dexscreener",
    "quotaRemaining": 97,
    "quotaResetAt": 1704153600000
  }
}
```

### swap.get_quote

**Request (requires pro plan):**

```json
{
  "tool": "swap.get_quote",
  "params": {
    "inputMint": "So11111111111111111111111111111111111111112",
    "outputMint": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    "inputAmountRaw": "1000000000",
    "slippageBps": 50
  },
  "token": "eyJwbGFuIjoicHJvIn0.abc123",
  "walletAddress": "YourWalletBase58Here"
}
```

**Response:**

```json
{
  "tool": "swap.get_quote",
  "success": true,
  "data": {
    "quote": {
      "inputAmountRaw": "1000000000",
      "outputAmountRaw": "149500000",
      "slippageBps": 50,
      "priceImpactBps": 2,
      "provider": "jupiter"
    }
  },
  "metadata": {
    "provenance": "jupiter",
    "quotaRemaining": 994
  }
}
```

---

## 8. Claude Desktop / Cursor Setup

Full MCP SDK transport integration (stdio/SSE transport) is out of scope for the current release. The HTTP API works with any `fetch()`-capable client.

To use GEM HUNTER data in AI agents:

1. Obtain an entitlement proof token via `GET /api/subscription/verify`.
2. POST tool calls to `/api/mcp/call` from your agent code.
3. Parse the `McpResponse` JSON — all results are in the `data` field.

Refer to individual tool documentation for `fetch()`-based client configuration.

---

## 9. Sample Agent Prompts

```
# Prompt 1 — Token research
"Use tokens.get_details and tokens.get_risk_report to analyze
So11111111111111111111111111111111111111112 on Solana.
Summarize the key risk findings without making price predictions."

# Prompt 2 — Portfolio review
"Use wallet.get_public_balances to list all tokens held at
<wallet_address> and use tokens.get_details for the top 3
by estimated value."

# Prompt 3 — New opportunity scouting
"Use scanner.get_new_pairs with limit=20 to find recently listed
Solana token pairs, then use tokens.get_risk_report on the first
3 results. Flag any with 'critical' or 'high' severity findings."
```

---

## 10. Security Boundaries

The MCP gateway will never:

- Sign or broadcast transactions
- Store private keys or seed phrases
- Execute swaps or transfers autonomously
- Modify subscription state
- Return another user's private data
- Provide arbitrary Solana RPC passthrough

**EVM swap: NOT_SUPPORTED.** Swap tools work on Solana only. EVM chains return `NOT_SUPPORTED` errors.
