# Deployment Guide

Production deployment on Vercel plus the self-hosted inference service. GEM HUNTER is a single Next.js 14 app — frontend, API routes, and the MCP gateway deploy together.

## 1. Vercel deployment

1. Import the repository (GitHub) at vercel.com — framework auto-detects as Next.js.
2. Set Environment Variables (Project → Settings → Environment Variables) — see [CONFIGURATION.md](CONFIGURATION.md) for the full table. Server-side only vars (`JUPITER_API_KEY`, `PINATA_*`, `SUBSCRIPTION_*`, `SOLANA_RPC_URL`, `ALLOWED_ORIGIN`) must be scoped to Production and never prefixed `NEXT_PUBLIC_`.
3. Deploy. Verified build command: `npm run build` (compiles clean; 20 pages).
4. Verify after deploy: `GET /api/mcp/tools` returns the catalogue; `GET /api/ai/inference` (health) reflects whether Ollama is reachable from the deployment.

**TLS/CORS:** TLS is Vercel-managed. Security headers (CSP, HSTS `max-age=31536000; includeSubDomains; preload`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, strict `Permissions-Policy`) are set globally in `vercel.json`. MCP routes emit restrictive CORS pre-flight with `Access-Control-Allow-Origin: $ALLOWED_ORIGIN` (default `https://gemhunter.app`) — never a wildcard.

**Rate limiting:** all API routes enforce rate limits via a shared module (`src/lib/security/rateLimit.ts`). When `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set, the Upstash Redis sliding-window backend is used (consistent across serverless instances). Without them, the module falls back to an in-memory Map with pruning — single-instance semantics, see KNOWN_LIMITATIONS item 17.

**Upstash Redis setup (optional but recommended for production):**
1. Create a database at https://console.upstash.com
2. Copy the REST URL and REST token from the database dashboard.
3. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in Vercel env vars.
4. The app auto-detects and uses Redis at startup; no code change needed.

**CSP checklist (Phase 09):**
- CSP is delivered as `Content-Security-Policy-Report-Only` via `src/middleware.ts` (nonce-based, per request).
- Violations are reported to `POST /api/csp-report` (rate-limited, no PII logged).
- Before switching to enforce mode (`Content-Security-Policy`), browse all app pages with the browser's CSP report panel open and verify zero violations.
- Known acceptable exceptions: `style-src 'unsafe-inline'` (Tailwind/Next.js injects styles; documented).
- `unsafe-eval` is excluded from production CSP; only present in development for HMR.

## 2. Ollama inference service (self-hosted)

The AI module requires an operator-controlled Ollama server reachable by the deployment. It is **not** provided by Vercel — run it on your own host (VPS/GPU box) and expose it privately.

| Requirement          | Spec                                                     |
| -------------------- | -------------------------------------------------------- |
| Model                | `llama3.2:3b` (default; configurable via `OLLAMA_MODEL`) |
| CPU-only host        | 16 GB RAM, modern x86-64                                 |
| GPU host (3B)        | 4 GB VRAM                                                |
| GPU host (8B models) | 8 GB VRAM                                                |
| Latency budget       | 2–15 s per request (30 s timeout in the proxy)           |

Setup:

```bash
# on the inference host
curl -fsSL https://ollama.com/install.sh | sh
ollama pull llama3.2:3b
ollama serve   # listens on :11434
```

- Set `OLLAMA_BASE_URL` (e.g. `https://ollama.yourdomain.tld`) and `OLLAMA_MODEL` in the Vercel env.
- Put Ollama behind TLS (reverse proxy) and restrict access to the Vercel egress IPs / an allowlist; do not expose it publicly.
- Model licensing (Llama 3.2 vs Mistral 7B Apache-2.0): verify commercial terms before production — see [AI_ARCHITECTURE.md](AI_ARCHITECTURE.md) section 7.
- If Ollama is down, users silently receive the deterministic offline analyzer — availability of the app does not depend on the inference host.

## 3. RPC provider configuration

| Purpose                            | Variable                                                                     | Recommendation                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Wallet/RPC (browser)               | `NEXT_PUBLIC_RPC_URL` (+ `NEXT_PUBLIC_MAINNET_RPC_URL` for `getRpcEndpoint`) | Helius / Alchemy / QuickNode paid tier; public endpoints have no SLA and log a warning |
| Devnet                             | `NEXT_PUBLIC_DEVNET_RPC_URL`                                                 | Helius devnet or public devnet                                                         |
| Subscription verification (server) | `SOLANA_RPC_URL`                                                             | Same provider, server-side                                                             |

Vercel serverless functions need egress to `api.jup.ag`, `api.dexscreener.com`, `api.pinata.cloud`, your RPC endpoint, and the Ollama host.

## 4. Monitoring

- **Vercel:** request logs + Runtime logs (filter `X-Request-Id` from API responses), deployment webhooks.
- **Health endpoints:** `GET /api/ai/inference` (Ollama reachability), `GET /api/mcp/tools` (gateway up).
- **Upstream dashboards:** Jupiter portal (quota/429 rates), Pinata, RPC provider status pages.
- No user-identifying data is logged by design (wallet addresses, prompts, and keys are never logged).

## 5. Secrets management

- All secrets live in Vercel Environment Variables (encrypted at rest by Vercel).
- Rotation procedure: [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md) (rotate `SUBSCRIPTION_VERIFIER_SECRET` last to invalidate MCP proofs in one step).
- Never commit `.env.local`; secrets never appear in docs or the client bundle (grep-verified in Phase 08).

## 6. Configuration backup (no database — no DB backup procedure)

There is no user database (ADR-001). The on-chain subscription state is the source of truth for entitlements; token balances live on-chain. What must be backed up:

| Asset                      | Where             | Backup                                                                                                                  |
| -------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Environment variables      | Vercel dashboard  | Export values to the operator's secret manager (1Password/Vault) — values are NOT recoverable from Vercel after removal |
| `vercel.json`, CSP/headers | git repo          | git history is the backup                                                                                               |
| Fee wallet keypair         | operator custody  | cold storage / multisig — loss is unrecoverable                                                                         |
| Ollama config (model tags) | inference host    | `ollama list` snapshot in runbook                                                                                       |
| Chain/RPC dependencies     | provider accounts | provider-side; document account IDs and contacts                                                                        |

## 7. Rollback

Vercel Dashboard → Deployments → promote the previous healthy deployment (or `vercel rollback`). Configuration-only; no data migration. Env var changes are their own rollback — restore previous values and redeploy. Full procedure: [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md).

## 8. Deployment checklist

- [ ] Env vars set for Production (incl. `SUBSCRIPTION_VERIFIER_SECRET`, `ALLOWED_ORIGIN`)
- [ ] Upstash Redis configured (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`) or in-memory fallback accepted
- [ ] RPC endpoints on paid providers
- [ ] Ollama host up and reachable; `GET /api/ai/inference` → `available: true`
- [ ] `GET /api/health` → `{ status: 'ok', deps: { rpc: true } }`
- [ ] CSP/HSTS verified on the live domain (check response headers)
- [ ] `npm run build` passes in CI on the deployed commit
- [ ] Browse all app pages with CSP Report-Only active; zero unexpected violations (or all documented)
- [ ] Open security blockers (SEC-23/24/26) either fixed or formally risk-accepted
- [ ] Subscription still mock — do not advertise paid plans
