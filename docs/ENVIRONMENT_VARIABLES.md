# Environment Variables — GEM HUNTER

> **No paid API key required for development.**  
> All variables marked Optional are not required to run the app locally on devnet.  
> `NEXT_PUBLIC_*` variables are embedded in the browser bundle — never put secrets in them.

Last updated: Phase 09 (2026-12-10)

---

## Client-side Variables (browser bundle)

> ⚠️ **NEXT_PUBLIC_* variables are visible in the browser bundle.** Never store secrets, tokens, or private keys in any NEXT_PUBLIC_* variable.

| Name | Public/Private | Required/Optional | Default | Description |
|---|---|---|---|---|
| `NEXT_PUBLIC_SOLANA_NETWORK` | Public | Optional | `devnet` | Active Solana network. Set to `mainnet-beta` for production. |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Public | Required if mainnet | _(none — devnet uses public endpoint)_ | Custom RPC endpoint. Required when `NEXT_PUBLIC_SOLANA_NETWORK=mainnet-beta`. Use Helius, QuickNode, or Alchemy. |
| `NEXT_PUBLIC_PLATFORM_FEE_WALLET` | Public | Optional | _(none)_ | Base58 Solana address for the platform fee wallet. Must be registered at station.jup.ag before swaps collect fees. |

### Deprecated (still read for backward compat, will be removed)

| Name | Replacement |
|---|---|
| `NEXT_PUBLIC_RPC_URL` | `NEXT_PUBLIC_SOLANA_RPC_URL` |
| `NEXT_PUBLIC_MAINNET_RPC_URL` | `NEXT_PUBLIC_SOLANA_RPC_URL` |
| `NEXT_PUBLIC_NETWORK` | `NEXT_PUBLIC_SOLANA_NETWORK` |

---

## Server-side Variables (never in browser bundle)

| Name | Public/Private | Required/Optional | Default | Description |
|---|---|---|---|---|
| `SOLANA_RPC_URL` | Private | Optional | Derived from `NEXT_PUBLIC_SOLANA_NETWORK` | Server-side Solana RPC URL for subscription verification and on-chain queries. Falls back to `NEXT_PUBLIC_SOLANA_RPC_URL` or the public devnet/mainnet-beta endpoint. |
| `PLATFORM_FEE_BPS` | Private | Optional | `50` | Platform fee in basis points (50 = 0.5%). Integer 0–1000. |
| `JUPITER_API_KEY` | Private | Optional | _(none — public API used)_ | Jupiter API key from portal.jup.ag. Required only if you need higher rate limits than the free public API provides. |
| `PINATA_JWT` | Private | Optional | _(none)_ | Pinata JWT for IPFS uploads (token creation flow). Required if `create-token` upload feature is used. |
| `PINATA_API_KEY` | Private | Optional | _(none)_ | Pinata API key (alternative to JWT auth). |
| `PINATA_SECRET_API_KEY` | Private | Optional | _(none)_ | Pinata secret API key (paired with `PINATA_API_KEY`). |
| `PINATA_GATEWAY_URL` | Private | Optional | _(none)_ | Custom Pinata IPFS gateway URL (e.g. `https://your-gateway.mypinata.cloud`). |
| `SUBSCRIPTION_VERIFIER_SECRET` | Private | **Required in production** | _(none)_ | HMAC secret for signing and verifying subscription credentials. Must be ≥32 characters in production. Generate with: `openssl rand -hex 32`. |
| `OLLAMA_BASE_URL` | Private | Optional | _(none)_ | Base URL for local Ollama AI server (e.g. `http://localhost:11434`). Without this, AI falls back to deterministic analyzer. |
| `OLLAMA_MODEL` | Private | Optional | _(none)_ | Ollama model name (e.g. `llama3`, `mistral`). Used when `OLLAMA_BASE_URL` is set. |
| `ALLOWED_ORIGIN` | Private | Optional | _(none)_ | CORS allowed origin for MCP gateway endpoints. |
| `UPSTASH_REDIS_REST_URL` | Private | Optional | _(none)_ | Upstash Redis REST URL for distributed rate limiting across serverless instances. Not required — in-memory fallback is used without it. |
| `UPSTASH_REDIS_REST_TOKEN` | Private | Optional | _(none)_ | Upstash Redis REST auth token. Required when `UPSTASH_REDIS_REST_URL` is set. |
| `MOCK_SUBSCRIPTION_PROGRAM_ID` | Private | Optional | _(none)_ | When set, enables mock subscription mode. All users resolve to free tier from `MOCK_WALLET_PLAN_MAP`. Remove before activating real billing. |
| `MOCK_WALLET_PLAN_MAP` | Private | Optional | _(none)_ | JSON map of wallet address → plan name for mock subscription mode. Example: `{"WALLET1":"pro","WALLET2":"premium"}`. |
| `SUBSCRIPTION_PROGRAM_ID` | Private | Optional | _(none)_ | Real on-chain Solana program ID for subscription contract. Set this (and remove `MOCK_SUBSCRIPTION_PROGRAM_ID`) only after the program is audited and deployed. |

---

## Minimum .env.local for Development (devnet, no paid services)

```env
# Devnet — no other vars required for local development
NEXT_PUBLIC_SOLANA_NETWORK=devnet

# Optional: mock one wallet as pro for local testing
MOCK_SUBSCRIPTION_PROGRAM_ID=MOCK
MOCK_WALLET_PLAN_MAP={"YOUR_DEV_WALLET":"pro"}

# Generate a local secret (not production-grade):
SUBSCRIPTION_VERIFIER_SECRET=dev-secret-at-least-32-chars-long-here
```

## Minimum .env.production for Vercel Deployment (mainnet-beta)

```env
NEXT_PUBLIC_SOLANA_NETWORK=mainnet-beta
NEXT_PUBLIC_SOLANA_RPC_URL=https://your-helius-or-quicknode-endpoint
SOLANA_RPC_URL=https://your-server-side-rpc-endpoint
NEXT_PUBLIC_PLATFORM_FEE_WALLET=<your-registered-fee-wallet-base58>
PLATFORM_FEE_BPS=50
SUBSCRIPTION_VERIFIER_SECRET=<64-char-hex-generated-with-openssl>
# PINATA_JWT, JUPITER_API_KEY, ALLOWED_ORIGIN as needed
```

---

## Security Notes

1. Never commit `.env.local` or `.env.production` to git.
2. `SUBSCRIPTION_VERIFIER_SECRET` protects auth tokens — treat it as a signing key. Rotate immediately if compromised.
3. `PINATA_JWT` grants IPFS upload rights. Store in Vercel environment variables only.
4. `MOCK_SUBSCRIPTION_PROGRAM_ID` must be absent or unset in production if real billing is active.
5. Upstash credentials (`UPSTASH_REDIS_REST_TOKEN`) grant full read/write to your Redis instance. Scope them to this service only.
