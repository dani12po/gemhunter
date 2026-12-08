# Configuration Reference

Every environment variable GEM HUNTER reads, with classification, safe default, and description. Copy `.env.local.example` to `.env.local` and fill in what you need. **No variable is required to run locally** — the app defaults to devnet + public RPC.

Legend: **public** = bundled into the browser (`NEXT_PUBLIC_` prefix required); **server** = server-side only, never use the `NEXT_PUBLIC_` prefix for these.

## Network & RPC

| Variable                      | Class  | Default                               | Description                                                                                                                                                                    |
| ----------------------------- | ------ | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_NETWORK`         | public | `devnet`                              | `devnet` or `mainnet-beta`. Invalid values fall back to devnet (`src/lib/network/defaults.ts`). Mainnet requires explicit opt-in.                                              |
| `NEXT_PUBLIC_RPC_URL`         | public | extrnode public endpoint              | Mainnet RPC used by the wallet provider and the liquidity page. Use Helius/Alchemy/QuickNode for production.                                                                   |
| `NEXT_PUBLIC_DEVNET_RPC_URL`  | public | `https://api.devnet.solana.com`       | Devnet RPC override.                                                                                                                                                           |
| `NEXT_PUBLIC_MAINNET_RPC_URL` | public | public mainnet RPC (warned)           | Mainnet RPC read by `getRpcEndpoint()` in `src/lib/network/defaults.ts`. Note: this is a separate variable from `NEXT_PUBLIC_RPC_URL` — set both if you customize mainnet RPC. |
| `SOLANA_RPC_URL`              | server | `https://api.mainnet-beta.solana.com` | RPC used by the subscription verifier (`/api/subscription/verify` and `src/lib/subscription/verifier.ts`).                                                                     |

## Jupiter (swap)

| Variable          | Class  | Default | Description                                                                                                                                                                                                                            |
| ----------------- | ------ | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `JUPITER_API_KEY` | server | empty   | Jupiter API key, used **only** by `/api/jupiter/quote` and `/api/jupiter/swap` (server-side proxy — SEC-05). Never prefix with `NEXT_PUBLIC_`. Without a key swaps still work but are rate-limited. Register at https://portal.jup.ag. |

## Platform fee

| Variable                          | Class  | Default | Description                                                                                                                                                                                                                                             |
| --------------------------------- | ------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_PLATFORM_FEE_WALLET` | public | —       | **Currently not read by code.** The fee wallet is hardcoded in `src/lib/constants.ts` (`PLATFORM_FEE_WALLET`, fee 50 bps). The env var is reserved for a future override; changing the fee wallet today requires editing `constants.ts` and rebuilding. |

## Pinata (create-token logo upload)

| Variable            | Class  | Default | Description                                                                                                                              |
| ------------------- | ------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `PINATA_API_KEY`    | server | —       | Pinata API key. Required for the logo upload feature; without it `/api/upload` returns 500. https://app.pinata.cloud/developers/api-keys |
| `PINATA_SECRET_KEY` | server | —       | Pinata secret key, same registration.                                                                                                    |

## Subscription & entitlement

| Variable                       | Class  | Default                          | Description                                                                                                                                                                                                |
| ------------------------------ | ------ | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SUBSCRIPTION_VERIFIER_SECRET` | server | —                                | HMAC signing secret for entitlement proofs used by the MCP gateway. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Required for the MCP proof flow to function. |
| `MOCK_SUBSCRIPTION_PROGRAM_ID` | server | `mock` (in `.env.local.example`) | Any non-empty value enables mock subscription verification (dev/test only). Blocked in production (`NODE_ENV === 'production'`).                                                                           |
| `MOCK_WALLET_PLAN_MAP`         | server | `{}`                             | JSON mapping wallet address → plan, only read when mock mode is on. Example: `{"YourWallet":"pro"}`                                                                                                        |
| `SUBSCRIPTION_PROGRAM_ID`      | server | —                                | Address of the deployed on-chain subscription program. **Leave empty until the program is audited and deployed** (see [SUBSCRIPTION.md](SUBSCRIPTION.md) — currently mock only).                           |

## AI inference

| Variable          | Class  | Default                  | Description                                                                                                            |
| ----------------- | ------ | ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `OLLAMA_BASE_URL` | server | `http://localhost:11434` | Base URL of the self-hosted Ollama server. Not in `.env.local.example` yet — add it manually if you run the AI module. |
| `OLLAMA_MODEL`    | server | `llama3.2:3b`            | Model tag passed to Ollama.                                                                                            |

## CORS / gateway

| Variable         | Class  | Default                 | Description                                                                                                        |
| ---------------- | ------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `ALLOWED_ORIGIN` | server | `https://gemhunter.app` | Allowed origin for MCP route CORS pre-flight responses (`/api/mcp/call`, `/api/mcp/auth/nonce`). Never a wildcard. |

## Vercel deployment

Set variables in Vercel Dashboard → Project → Settings → Environment Variables:

- `NEXT_PUBLIC_*` → Production, Preview, Development
- `PINATA_*`, `JUPITER_API_KEY`, `SUBSCRIPTION_*`, `SOLANA_RPC_URL`, `OLLAMA_*`, `ALLOWED_ORIGIN` → server-side, Production only

Minimum recommended for production: `NEXT_PUBLIC_NETWORK`, `NEXT_PUBLIC_RPC_URL` (paid provider), `NEXT_PUBLIC_PLATFORM_FEE_WALLET` (once wired), `JUPITER_API_KEY`, `PINATA_API_KEY` + `PINATA_SECRET_KEY` (if using create-token), `SUBSCRIPTION_VERIFIER_SECRET`.

**Never publish secrets in documentation, issues, or the client bundle.** Any variable containing `KEY`, `SECRET`, or `TOKEN` must never carry the `NEXT_PUBLIC_` prefix.
