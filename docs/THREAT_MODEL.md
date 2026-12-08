# GEM HUNTER — Threat Model (Phase 08)

**Scope:** repository `d:\gemhunter`, local/mock environment only. No third-party network attacks, no mainnet exploitation, no exploit publication. All testing used in-process keypairs, HMAC test secrets, and mock/stubbed upstreams.

**Architecture baseline:** Next.js 14 App Router, serverless (Vercel), no database (ADR-001), all signing in the user's wallet (ADR-007), on-chain/mock entitlement verification with short-lived HMAC proofs (ADR-005/006), MCP gateway with per-plan quota (ADR-006).

---

## 1. Assets

| #   | Asset                                  | Where it lives                                                                                                                   | Loss impact                              |
| --- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| A1  | User funds & transaction intent        | Browser wallet; swap/liquidity/burn flows (`src/components/swap/`, `src/app/liquidity/`, `src/app/burn-liquidity/`)              | Direct fund loss (irreversible on-chain) |
| A2  | Wallet signatures & session challenges | Nonce store `src/lib/mcp/auth.ts`; proof issuance `src/app/api/subscription/verify/route.ts`                                     | Auth impersonation, replay               |
| A3  | Subscription entitlement & billing     | `src/lib/subscription/verifier.ts` (HMAC proof, PDA parse); mock map env                                                         | Free-tier user consuming paid resources  |
| A4  | Platform fee wallet/config             | `src/lib/constants.ts` (hardcoded `GFK2…`), `PLATFORM_FEE_BPS`                                                                   | Fee redirection/loss                     |
| A5  | RPC / provider credentials             | `SOLANA_RPC_URL`, `PINATA_API_KEY/SECRET_KEY`, `JUPITER_API_KEY`, `SUBSCRIPTION_VERIFIER_SECRET`, `OLLAMA_BASE_URL` (server env) | Key theft, quota drain, proof forgery    |
| A6  | MCP/API quota & model inference        | `src/lib/mcp/quota.ts`, `src/lib/ai/rateLimiter.ts`, Ollama proxy                                                                | Resource exhaustion, cost abuse          |
| A7  | Token/market data integrity            | DexScreener / Jupiter / RPC responses feeding scanner, risk analyzer, AI prompts                                                 | Wrong decisions, injected content        |
| A8  | Frontend & deployment supply chain     | `package.json` (127 audit vulns, 2 critical), Vercel config, env vars                                                            | RCE, secret exfiltration, defacement     |

## 2. Threat Actors

| #   | Actor                         | Motivation / capability                                                                                                              |
| --- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| AC1 | Malicious user                | Quota abuse, entitlement forgery, oversized payloads, plan escalation                                                                |
| AC2 | Compromised browser extension | Reads/writes page state, can trick users into signing; cannot forge server HMAC                                                      |
| AC3 | Malicious token creator       | Hostile token name/symbol/metadata/logo → XSS vector, prompt injection into AI                                                       |
| AC4 | Prompt-injection content      | Untrusted strings flowing into LLM prompts (`promptBuilder.ts`)                                                                      |
| AC5 | Bot / agent abuse             | Nonce floods, MCP quota exhaustion, upload spam                                                                                      |
| AC6 | Compromised dependency        | 2 critical CVEs (`next` via postcss chain, `protobufjs`); trezor/walletconnect/reown chain unused at runtime but present in the tree |
| AC7 | Malicious RPC response        | Crafted `getAccountInfo` data poisoning subscription PDA parse (`verifier.ts`)                                                       |
| AC8 | Insider / admin mistake       | Mainnet default misconfiguration, committed secret, wrong fee wallet, CSP regression                                                 |

## 3. Attack Surface per Module

| Surface                                      | Module                                      | Trust boundary notes                                                                                                            |
| -------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/mcp/call`                         | `src/app/api/mcp/call/route.ts`             | Internet → server. Auth = HMAC proof; plan gate; quota; 10 KB params guard (added this phase); restrictive CORS OPTIONS (added) |
| `GET /api/mcp/auth/nonce`                    | `src/app/api/mcp/auth/nonce/route.ts`       | Issues one-time nonces; 20 req/min/IP; no-store                                                                                 |
| `GET /api/subscription/verify`               | `src/app/api/subscription/verify/route.ts`  | RPC read (devnet/mock); 60 s cache; 10 req/min/IP                                                                               |
| `POST /api/upload`                           | `src/app/api/upload/route.ts`               | MIME allowlist, 500 KB cap, 10 req/min/IP, 10 s Pinata timeouts                                                                 |
| `POST /api/ai/analyze` + `/api/ai/inference` | `src/app/api/ai/*`                          | Quota keyed by validated wallet or IP; Ollama only reachable server-side (localhost default)                                    |
| `GET/POST /api/jupiter/*` (new)              | `src/app/api/jupiter/{quote,swap}/route.ts` | Server-side Jupiter proxy; API key never leaves server                                                                          |
| Scanner / swap / liquidity / burn UI         | `src/components/**`, `src/app/**/page.tsx`  | Token metadata is untrusted render input (React text nodes); mint validated before URL interpolation                            |
| Entitlement verification                     | `src/lib/subscription/verifier.ts`          | PDA owner check, USDC mint check, min size 91 B, version check                                                                  |

## 4. Threat Matrix

| ID   | Threat                                        | Actor   | Surface                                 | Likelihood | Impact   | Severity | Control                                                                                   |
| ---- | --------------------------------------------- | ------- | --------------------------------------- | ---------- | -------- | -------- | ----------------------------------------------------------------------------------------- |
| T-01 | Nonce replay after first use                  | AC1     | `verifyNonceSignature`                  | Low        | High     | High     | One-time consumption; AUTH-01                                                             |
| T-02 | Expired challenge accepted                    | AC1     | nonce store                             | Low        | Medium   | Medium   | 5-min TTL; AUTH-03                                                                        |
| T-03 | HMAC proof tampering → plan escalation        | AC1     | `verifyProof`                           | Low        | Critical | Critical | HMAC-SHA256; AUTH-05/06, SUB-03                                                           |
| T-04 | Cross-plan escalation (free → pro tool)       | AC1     | plan gate step 5                        | Medium     | High     | High     | `isPlanSufficient` before dispatch; AUTH-09                                               |
| T-05 | Oversized `params` → handler DoS              | AC5     | `/api/mcp/call`                         | Medium     | Medium   | Medium   | 10 KB guard (SEC-21, fixed); MCP-01                                                       |
| T-06 | Unknown/tool namespace bypass                 | AC1     | catalogue step 2                        | Low        | High     | High     | Catalogue allowlist; MCP-02                                                               |
| T-07 | Quota bypass (11th call accepted)             | AC1     | `McpQuotaManager`                       | Low        | Medium   | Medium   | check-then-consume; MCP-03                                                                |
| T-08 | Prompt injection via token name               | AC3/AC4 | `buildTokenAnalysisPrompt`              | Medium     | Medium   | Medium   | `InputSanitizer`; AI-01                                                                   |
| T-09 | Wallet address leaked into prompt             | AC8     | `buildWalletSummaryPrompt`              | Low        | Medium   | Medium   | Address never embedded; AI-02                                                             |
| T-10 | XSS via token metadata                        | AC3     | React components                        | Low        | High     | High     | Text-node rendering only; no `dangerouslySetInnerHTML`; `escHtml` now real (SEC-10 fixed) |
| T-11 | SSRF / path injection via interpolated URL    | AC1     | `fetch(…${mint})`                       | Low        | High     | High     | Mint base58 validation (TokenSelectorModal); server fetches use fixed hosts               |
| T-12 | Unsafe `JSON.parse` in API routes             | AC8     | API routes                              | Low        | Medium   | Medium   | All instances wrapped in try/catch (audited)                                              |
| T-13 | `process.env` secret in client bundle         | AC8     | non-API `.tsx`                          | Medium     | High     | High     | Jupiter key moved to server proxy (SEC-05 fixed); no NEXT_PUBLIC_ secrets remain          |
| T-14 | Missing CSP/HSTS                              | AC8     | `vercel.json`                           | High       | Medium   | Medium   | CSP + HSTS + strict Permissions-Policy added (SEC-15 fixed)                               |
| T-15 | Invalid MIME upload                           | AC5     | `/api/upload`                           | Low        | Low      | Low      | MIME allowlist; UPL-01                                                                    |
| T-16 | 600 KB upload → quota/memory pressure         | AC5     | `/api/upload`                           | Medium     | Medium   | Medium   | 500 KB cap; UPL-02                                                                        |
| T-17 | `X-Plan` header trusted over proof            | AC1     | `/api/mcp/call`                         | Low        | High     | High     | Route reads only the HMAC proof; SUB-01                                                   |
| T-18 | Null/short account → premium assumed          | AC8/AC7 | `verifyEntitlement`/`_parseAccountData` | Low        | Critical | Critical | Fallback is always `free`; size/version/mint checks throw                                 |
| T-19 | Supply-chain CVE exploitation                 | AC6     | npm tree                                | Low        | High     | High     | 2 critical CVEs — see SEC-06, release blocker                                             |
| T-20 | Hardcoded platform fee wallet                 | AC8     | `constants.ts`                          | Low        | Medium   | Medium   | SEC-17 pending (fork policy decision)                                                     |
| T-21 | Quota key manipulation via fake walletAddress | AC1     | `/api/ai/analyze`                       | Medium     | Medium   | Medium   | walletAddress now validated before use as key (fixed this phase)                          |
| T-22 | Default mainnet when env missing              | AC8     | `SolanaProvider`                        | Medium     | High     | High     | Migrated to `network/defaults.ts` (devnet default) — SEC-07 closed for real this phase    |

## 6. Changes in Phase 09 (Backend Hardening)

| Change | Threat addressed |
|--------|-----------------|
| Unified rate-limit module with Upstash Redis backend (GH-S06) | T-07: quota bypass; bot abuse (AC5); per-instance inconsistency |
| `getClientIp` with TRUST_PROXY / TRUSTED_PROXY_HOPS controls | IP spoofing via crafted X-Forwarded-For headers |
| CSP with per-request nonce via middleware (GH-S07) | XSS via inline scripts; `unsafe-eval` removed from production |
| `Content-Security-Policy-Report-Only` mode + `/api/csp-report` | Visibility into CSP violations before enforcement |
| Uniform API response shape (`respond.ts`) + `X-Request-Id` | Operational tracing; prevents information leakage in error messages |
| Structured JSON logger with redaction (`log.ts`) | Prevents wallet/signature/key/prompt data appearing in logs (GH-S11) |
| `/api/health` endpoint | Ops visibility without exposing sensitive config |
| `Cross-Origin-Opener-Policy: same-origin-allow-popups` | Preserves wallet popup behavior while isolating opener access |
| HSTS without `preload` (safe default) | Avoids premature HSTS preload commitment |
| Removed `console.log` from API routes | GH-S11: no plaintext logging of request data |

```mermaid
flowchart TD
    subgraph Internet["Internet (untrusted)"]
        USER["User Browser"]
        BOT["Bot / Agent"]
        MALTOKEN["Malicious Token Creator"]
    end

    subgraph Vercel["Vercel Edge (trust boundary 1)"]
        NEXT["Next.js App Router"]
        subgraph API["API Routes (server-side)"]
            MCP_CALL["POST /api/mcp/call"]
            NONCE["GET /api/mcp/auth/nonce"]
            UPLOAD["POST /api/upload"]
            AI_ANALYZE["POST /api/ai/analyze"]
            JUP_PROXY["/api/jupiter/quote & swap"]
            SUB_VERIFY["GET /api/subscription/verify"]
        end
    end

    subgraph Libs["Server Libs (trust boundary 2)"]
        AUTH["mcp/auth.ts<br/>(nonce store)"]
        QUOTA["mcp/quota.ts (in-memory)"]
        VERIFIER["subscription/verifier.ts<br/>(HMAC proof)"]
        SANITIZER["mcp/sanitizer.ts"]
        PROMPTBUILD["ai/promptBuilder.ts<br/>(InputSanitizer)"]
        RATELIMIT["ai/rateLimiter.ts"]
    end

    subgraph External["External Services (untrusted responses)"]
        PINATA["Pinata IPFS"]
        OLLAMA["Ollama (local)"]
        RPC["Solana RPC"]
        JUPITER["Jupiter API"]
        DEXSCREENER["DexScreener (client-side reads)"]
    end

    USER -->|HTTPS| NEXT
    BOT -->|HTTPS| MCP_CALL
    MALTOKEN -->|token metadata| SANITIZER
    USER -->|swap UI| JUP_PROXY
    NEXT --> DEXSCREENER

    MCP_CALL --> AUTH
    MCP_CALL --> QUOTA
    MCP_CALL --> VERIFIER
    MCP_CALL --> SANITIZER
    NONCE --> AUTH
    SUB_VERIFY --> VERIFIER
    VERIFIER -->|mock or RPC| RPC
    UPLOAD -->|controlled fetch| PINATA
    AI_ANALYZE --> RATELIMIT
    AI_ANALYZE --> PROMPTBUILD
    JUP_PROXY --> JUPITER
```

Key boundary rules:

1. Everything left of the API routes is untrusted, including "the user is authenticated" — the only server-trusted identity is the HMAC proof and the wallet signature over a one-time nonce.
2. External service responses (Jupiter, DexScreener, RPC) are untrusted data, never instructions; they are sanitized before reaching prompts (`InputSanitizer` / `sanitizeMcpOutput`).
3. `NEXT_PUBLIC_*` values are public by definition; secrets must stay in server env only.
