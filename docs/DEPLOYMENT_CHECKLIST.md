# Deployment Checklist — GEM HUNTER (Vercel Free)

> **Note:** Vercel Free tier limits listed here are approximations. Values change.  
> Always verify against current Vercel documentation at deployment time: https://vercel.com/docs/limits

Last updated: Phase 09 (2026-12-10)

---

## Pre-Deployment Checklist

### 1. Clean install and typecheck

```powershell
npm ci
node_modules\.bin\tsc --noEmit
```

Expected: `npm ci` succeeds, `tsc` exits 0 errors.

### 2. Lint

```powershell
node_modules\.bin\eslint src
```

Expected: 0 errors (warnings are pre-existing, triaged in KNOWN_LIMITATIONS.md).

### 3. Tests

```powershell
node_modules\.bin\vitest run --pool=vmForks
```

Expected: all 705 tests passing (1 pre-existing failure in environment-specific pool mode is noted in PHASE-08-REPORT.md).

### 4. Production build

```powershell
npm run build
```

Expected: compiled successfully, no TypeScript errors, no missing module errors.

### 5. Secret scan

```powershell
node scripts/scan-secrets.mjs
```

Expected: "No secrets detected."

### 6. Additional checks

```powershell
node scripts/check-no-raw-hex.mjs
node scripts/check-contrast.mjs
npm audit
```

Expected: hex check PASS, contrast PASS. `npm audit` — review and document any new critical/high vulns before deploying.

---

## Required Environment Variables Before Deployment

Set these in Vercel project settings → Environment Variables:

| Variable | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_SOLANA_NETWORK` | Yes | Set to `mainnet-beta` for production |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Yes (mainnet) | Helius, QuickNode, or Alchemy endpoint |
| `SOLANA_RPC_URL` | Recommended | Server-side RPC; falls back to public endpoint if unset |
| `SUBSCRIPTION_VERIFIER_SECRET` | Yes | ≥32 chars; generate with `openssl rand -hex 32` |
| `NEXT_PUBLIC_PLATFORM_FEE_WALLET` | Recommended | Your fee wallet — register at station.jup.ag first |
| `PLATFORM_FEE_BPS` | Optional | Default 50 (0.5%) |
| `ALLOWED_ORIGIN` | Recommended | Your production domain for CORS |

Optional for full feature set:

| Variable | Feature |
|---|---|
| `PINATA_JWT` | Token creation (IPFS upload) |
| `JUPITER_API_KEY` | Higher Jupiter API rate limits |
| `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | Consistent cross-instance rate limiting and durable quota counters |
| `VISITOR_COOKIE_SECRET` | Signed httpOnly cookie for anonymous visitor ID; falls back to IP hash without it |
| `CSP_ENFORCE` | Switch CSP from Report-Only to enforced; set `true` only after clean CSP report traffic |
| `OLLAMA_BASE_URL` | Live AI inference (not available on Vercel) |

---

## Vercel Free Tier Constraints

> ⚠️ **Verify these values against current Vercel documentation at deployment time. Limits change.**  
> Reference: https://vercel.com/docs/limits  
> Reference: https://vercel.com/pricing

| Constraint | Approximate Value (Hobby plan) | Notes |
|---|---|---|
| Serverless function execution time | 10s default, up to 60s max | Most API routes complete well within 10s; scanner may approach limit on large batch |
| Edge middleware execution time | 1s | GEM HUNTER middleware is lightweight CSP/auth (< 1ms expected) |
| Build time | 45 minutes | Full build is currently < 2 minutes |
| Function count | 12 (Hobby) | GEM HUNTER has ~15 API routes; may require Vercel Pro or route consolidation |
| Bandwidth | 100 GB/month (Hobby) | Verify at deployment time |
| Serverless function memory | 1024 MB default | LRU caches are bounded (500 entries max in dexscreener.ts) |
| Cron jobs | Not available on Hobby | GEM HUNTER does not use cron |
| Always-on workers | Not available on Vercel | Background indexing requires a separate self-hosted worker (see OPTIONAL_WORKER.md) |

### Function count risk

GEM HUNTER currently has approximately:
- `/api/market/new` → 1 function
- `/api/market/summary` → 1 function
- `/api/health` → 1 function
- `/api/auth/*` → ~3 functions
- `/api/jupiter/*` → ~2 functions
- `/api/wallet/*` → ~2 functions
- `/api/ai/*` → ~2 functions
- `/api/mcp` → 1 function
- `/api/subscription/*` → ~2 functions
- `/api/upload` → 1 function
- `/api/csp-report` → 1 function

**Action:** Count actual function slots used before deploying to Hobby. If over 12, upgrade to Vercel Pro or consolidate routes.

---

## Post-Deployment Verification

After deploying, run these manual checks:

### Health check
```
GET https://your-domain.vercel.app/api/health
```
Expected response: `{ "status": "ok", "ts": <timestamp> }`

### Scanner
```
Navigate to: https://your-domain.vercel.app/app/scanner
```
Expected: token list loads, no console errors, freshness timestamp visible.

### Token detail
```
Navigate to: https://your-domain.vercel.app/app/token/<a-known-solana-token-address>
```
Expected: token data loads with source and fetchedAt timestamp.

### Authentication flow
- Connect a wallet
- Verify auth challenge issued and signed
- Verify subscription status resolves (free tier expected without SUBSCRIPTION_PROGRAM_ID)

### CSP report check
```
GET https://your-domain.vercel.app/api/csp-report (or monitor logs)
```
Check for any CSP violations in first 24 hours before switching to enforce mode.

---

## CSP Enforcement Switch Procedure

The middleware ships with `Content-Security-Policy-Report-Only` (default, `CSP_ENFORCE=false`).
Violations are logged to `/api/csp-report` but not blocked.

To promote to enforced mode:

1. Deploy to production with `CSP_ENFORCE=false` (default).
2. Monitor `/api/csp-report` logs for 24–48 hours.
3. Resolve all reported violations (inline scripts, external resources, fonts, etc.).
4. Set `CSP_ENFORCE=true` in Vercel Environment Variables.
5. Redeploy. The middleware will now use `Content-Security-Policy` (enforced).

**Do not set `CSP_ENFORCE=true` without a clean CSP report log — it will break the app for users.**

---

## Notes

- **No always-on worker available on Vercel.** Continuous monitoring features (if implemented) require a separate worker. See `docs/OPTIONAL_WORKER.md`.
- **Ollama AI** runs locally only; not available on Vercel serverless. AI falls back to deterministic analyzer automatically.
- **Subscription program** is currently mock. All users resolve to free tier. Do not advertise paid plans until the program is audited and deployed on-chain.
- **Legal pages** (`/legal/terms`, `/legal/privacy`, `/legal/risk`) are drafts. Review with legal counsel before serving paying users.
