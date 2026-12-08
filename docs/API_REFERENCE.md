# API Reference

All HTTP endpoints under the app root. All responses are JSON. Rate limits are per-IP unless noted, enforced in-memory (single-instance — see KNOWN_LIMITATIONS). Common headers on sensitive routes: `Cache-Control: no-store`, `Content-Security-Policy: default-src 'none'`, `X-Request-Id`.

---

## POST /api/upload

Token logo + metadata upload to Pinata IPFS. **Auth: none.**

- **Request:** `multipart/form-data` — `logo` (file, required), `name`, `symbol`, `description` (strings)
- **Validation:** MIME ∈ {jpeg, png, gif, webp}; max 500 KB; requires `PINATA_API_KEY` + `PINATA_SECRET_KEY` env
- **Rate limit:** 10 req/min per IP
- **Success 200:** `{ success: true, metadataUrl: "https://gateway.pinata.cloud/ipfs/<hash>" }`
- **Errors:** 400 invalid file/type/size or no file · 429 rate limit · 500 missing keys or upstream Pinata failure

---

## POST /api/ai/analyze

AI analysis (token / wallet / score). **Auth: none** — quota keyed by `walletAddress` (validated Solana/EVM address) or client IP, free plan (3/day).

- **Request:** `{ type: "token" | "wallet" | "score", tokenAddress?: string, walletAddress?: string }`
- **Validation:** addresses must match Solana base58 or EVM `0x…40` regex
- **Success 200:** `AiResponse` — `{ text, evidences: AiEvidence[], confidence: 'high'|'medium'|'low', isModelGenerated: boolean, warnings: string[], tokensUsed: number }` (includes "not financial advice" warning). Falls back to the deterministic offline analyzer when Ollama is unreachable — never fails user-visibly.
- **Errors:** 400 invalid JSON / type / address format · 429 `quota_exceeded` `{ remaining, resetAt }`

Note: real-time market evidence fetching is deferred (placeholder evidence); see KNOWN_LIMITATIONS.

---

## GET /api/ai/inference

Ollama health check. **Auth: none.**

- **Response 200:** `{ available: boolean, modelId?: string }`
- **POST /api/ai/inference** (same path): `{ prompt: string, maxTokens?: number }` → 200 `{ response, eval_count }` · 400 invalid body · 503 Ollama not running. Prompt content is never logged.

---

## GET /api/subscription/verify

On-chain (or mock) entitlement check for UI display. **Auth: none** (public, wallet as query param). Does **not** issue proof tokens.

- **Request:** `?wallet=<base58>` (also validated via `PublicKey`)
- **Rate limit:** 10 req/min per IP; result cached 60 s per wallet
- **Success 200:** `{ plan, expiryTs, isActive, source }` — read-only for UI. `source`: `"onchain"` or `"fallback_free"`.
- **Errors:** 400 invalid/missing wallet · 429 rate limit

---

## GET /api/auth/challenge

Issue a stateless sign-in challenge. **Auth: none.**

- **Request:** `?wallet=<base58>`
- **Rate limit:** 10 req/min per IP; `Cache-Control: no-store`
- **Success 200:** `{ message, challengeToken, expiresAt, ttl: 120 }` — `message` is the canonical string the wallet must sign; `challengeToken` carries HMAC-signed payload with 120 s TTL.
- **Errors:** 400 invalid wallet · 429 rate limit · 500 auth secret not configured

---

## POST /api/auth/session

Submit a wallet signature to receive an entitlement proof token. **Auth: none** (signature is the proof of identity).

- **Request:** `{ wallet: base58, signature: base64, challengeToken: string }`
- **Validation:** HMAC of challenge token verified constant-time (`timingSafeEqual`), wallet match checked, challenge not expired, Ed25519 signature valid, server reconstructs the canonical message (never trusts client `message`)
- **Rate limit:** 10 req/min per IP; `Cache-Control: no-store`
- **Success 200:** `{ proof, plan, isActive, source, expiryTs, expiresIn: 300 }` — `proof` is the HMAC-signed wallet-bound entitlement token (TTL 5 min); `proof.sub` = authenticated wallet address
- **Errors:** 400 invalid JSON/wallet/missing fields · 401 `AUTH_INVALID` (bad HMAC, expired challenge, bad signature) · 429 rate limit · 500 session failed

---

## GET /api/subscription/plans

Static plan catalogue. **Auth: none.** `Cache-Control: public, max-age=3600`.

- **Response 200:** `{ plans: PlanDefinition[] }` — id, displayName, priceUsd, periodDays, aiRequestsPerDay, description, features[] (free/starter/pro/elite; starter carries the 7-day non-renewing pass note)

---

## Market data routes (Phase 06)

### GET /api/market/new

Fetch latest Solana token profiles with scores. **Auth: none.** Rate-limited 30 req/min per IP.

- **Request:** `?mode=latest|boosted|both` (default: `both`)
- **Cache-Control:** `s-maxage=10, stale-while-revalidate=30`
- **Success 200:** `{ data: TokenData[], updatedAt: number, source: "dexscreener", stale: boolean }`
- **Errors:** 400 invalid mode · 429 rate limit · 503 upstream unavailable

Internally: fetches profiles → batch-resolves pairs (`/latest/dex/tokens/{addr1,addr2,...}`, max 30 per request) → scores with `hitungSkor`/`hitungGemScore` → returns sorted list. LRU cache 5 min per address.

---

### GET /api/market/token/[address]

Fetch market data + score for a specific token address.

- **Request:** `address` path param — Solana base58 (32–48 chars, optional "pump" suffix)
- **Cache-Control:** `s-maxage=10, stale-while-revalidate=30`
- **Success 200:** `{ token: TokenData, marketData: DexPair, updatedAt: number }`
- **Errors:** 400 invalid address · 404 not found · 503 upstream unavailable

---

### GET /api/market/summary

Lightweight snapshot for landing page / overview widget.

- **Cache-Control:** `s-maxage=10, stale-while-revalidate=30`
- **Success 200:** `{ data: { tokensScanned, topGainerSymbol, topGainerPercent, topNarrative, updatedAt, source }, stale: boolean }`
- Returns `{ data: null, stale: true }` when data is unavailable or stale > 5 minutes.

---

## POST /api/mcp/callMCP gateway tool invocation. **Auth: wallet-bound entitlement proof** (from `POST /api/auth/session`).

- **Request:** `{ tool: string, params?: object (≤10 KB serialized), token: string }` — `walletAddress` field accepted for compatibility but must match `proof.sub` or the request is rejected
- **Gates (in order):** tool exists → params size → auth token valid+active → wallet identity derived from `proof.sub` → plan ≥ tool minPlan → tool supported → daily quota (plan-based) → IP rate (100/min) → wallet rate (60/min)
- **Success 200:** `McpResponse` — `{ tool, success: true, data, metadata: { requestId, timestamp, quotaRemaining, quotaResetAt } }`; headers `X-Request-Id`, `X-Quota-Remaining`
- **Error codes:** `INVALID_PARAMS` 400 · `AUTH_REQUIRED`/`AUTH_INVALID` 401 · `PLAN_REQUIRED` 403 (with `upgradeUrl: /subscription`) · `TOOL_NOT_FOUND` 404 · `QUOTA_EXCEEDED`/`RATE_LIMITED` 429 (with `retryAfter`) · `NOT_SUPPORTED` 501 · `UPSTREAM_ERROR` 502/504 (timeout) · `INTERNAL_ERROR` 500

---

## GET /api/mcp/tools

Public tool catalogue. **Auth: none.** `Cache-Control: public, max-age=3600`.

- **Response 200:** `{ tools: [{ name, description, riskClass, minPlan, quotaCost, timeoutMs, sideEffects, supported }], count }`

---

## GET /api/mcp/auth/nonce

**Deprecated** — use `GET /api/auth/challenge` instead. Retained for backward compatibility.

One-time nonce for wallet-signature auth. **Auth: none.**

- **Request:** `?wallet=<base58>`
- **Rate limit:** 20 req/min per IP; nonces TTL 300 s, `Cache-Control: no-store`
- **Response headers:** `Deprecation: true`, `Link: </api/auth/challenge>; rel="successor-version"`
- **Response 200:** `{ nonce, expiresAt, ttl, message, _deprecated: true, _successor: "/api/auth/challenge" }`
- **Errors:** 400 invalid wallet · 429 rate limit

---

## GET /api/jupiter/quote

Server proxy for Jupiter Quote API (`api.jup.ag/swap/v1/quote`). **Auth: none**; API key server-side.

- **Request:** `?inputMint=&outputMint=&amount=&slippageBps=&platformFeeBps=` — mints base58, amount `^\d{1,20}` base units, bps `^\d{1,4}`
- **Rate limit:** 60 req/min per IP; upstream timeout 10 s
- **Success 200:** Jupiter quote payload (inAmount/outAmount/otherAmountThreshold/priceImpact/route)
- **Errors:** 400 invalid params · 429 rate limit · 5xx/502 upstream error (status passed through or 502 "Jupiter quote unavailable")

---

## POST /api/jupiter/swap

Server proxy for Jupiter Swap API — returns an **unsigned** swap transaction. **Auth: none**; signing stays in the user wallet.

- **Request:** `{ quoteResponse: object, userPublicKey: base58, wrapAndUnwrapSol?: bool, feeAccount?: base58, platformFeeBps?: 0-1000, dynamicComputeUnitLimit?: bool, prioritizationFeeLamports?: "auto" }` — body ≤ 32 KB
- **Rate limit:** 30 req/min per IP; upstream timeout 15 s; only the allowlisted field subset is forwarded upstream
- **Success 200:** Jupiter swap payload (`swapTransaction` base64 unsigned, `lastValidBlockHeight`, …)
- **Errors:** 400 invalid body/fields · 429 rate limit · 502 "Jupiter swap unavailable"

---

## CORS

MCP routes emit restrictive pre-flight responses (`OPTIONS`) with `Access-Control-Allow-Origin: ALLOWED_ORIGIN` env (default `https://gemhunter.app`) — never a wildcard. Browser-facing pages are covered by the global CSP/HSTS in `vercel.json`.
