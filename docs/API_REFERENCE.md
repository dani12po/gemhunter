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

On-chain (or mock) entitlement verification. **Auth: none** (public, wallet passed as query param).

- **Request:** `?wallet=<base58>` (also validated via `PublicKey`)
- **Rate limit:** 10 req/min per IP; result cached 60 s per wallet
- **Success 200:** `{ plan, expiryTs, isActive, source, proof }` — `proof` is the HMAC entitlement token for MCP calls (TTL 5 min). `source`: `"onchain"` or `"mock"`.
- **Errors:** 400 invalid/missing wallet · 429 rate limit

---

## GET /api/subscription/plans

Static plan catalogue. **Auth: none.** `Cache-Control: public, max-age=3600`.

- **Response 200:** `{ plans: PlanDefinition[] }` — id, displayName, priceUsd, periodDays, aiRequestsPerDay, description, features[] (free/starter/pro/elite; starter carries the 7-day non-renewing pass note)

---

## POST /api/mcp/call

MCP gateway tool invocation. **Auth: entitlement proof** (`token` field from `/api/subscription/verify`).

- **Request:** `{ tool: string, params?: object (≤10 KB serialized), token: string, walletAddress: base58 }`
- **Gates (in order):** tool exists → params size → auth token valid+active → walletAddress valid → plan ≥ tool minPlan → tool supported → daily quota (plan-based) → IP rate (100/min) → wallet rate (60/min)
- **Success 200:** `McpResponse` — `{ tool, success: true, data, metadata: { requestId, timestamp, quotaRemaining, quotaResetAt } }`; headers `X-Request-Id`, `X-Quota-Remaining`
- **Error codes:** `INVALID_PARAMS` 400 · `AUTH_REQUIRED`/`AUTH_INVALID` 401 · `PLAN_REQUIRED` 403 (with `upgradeUrl: /subscription`) · `TOOL_NOT_FOUND` 404 · `QUOTA_EXCEEDED`/`RATE_LIMITED` 429 (with `retryAfter`) · `NOT_SUPPORTED` 501 · `UPSTREAM_ERROR` 502/504 (timeout) · `INTERNAL_ERROR` 500

---

## GET /api/mcp/tools

Public tool catalogue. **Auth: none.** `Cache-Control: public, max-age=3600`.

- **Response 200:** `{ tools: [{ name, description, riskClass, minPlan, quotaCost, timeoutMs, sideEffects, supported }], count }`

---

## GET /api/mcp/auth/nonce

One-time nonce for wallet-signature auth. **Auth: none.**

- **Request:** `?wallet=<base58>`
- **Rate limit:** 20 req/min per IP; nonces TTL 300 s, `Cache-Control: no-store`
- **Response 200:** `{ nonce, expiresAt, ttl, message }` — message = "Sign this nonce with your wallet to authenticate: <nonce>"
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
