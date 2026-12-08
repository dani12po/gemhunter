# Trading (Swap)

In-app token swaps on Solana via the Jupiter Aggregator API.

## Quote flow

All Jupiter traffic goes through **server-side proxies** (Phase 08 fix for SEC-05 — the API key never reaches the browser):

1. UI (SwapUI) fetches a quote: `GET /api/jupiter/quote?inputMint=&outputMint=&amount=&slippageBps=&platformFeeBps=`
2. The route validates inputs (base58 mints, integer amount, bounded bps), rate-limits 60 req/min per IP, and forwards to `https://api.jup.ag/swap/v1/quote` with the server-side `JUPITER_API_KEY`.
3. On confirm, the UI posts the quote response to `POST /api/jupiter/swap`, which returns an **unsigned** swap transaction (`swapTransaction`, base64).
4. The user signs in their wallet (Phantom/Solflare) and the wallet broadcasts. The server never sees private keys and never broadcasts.

Quote behavior in the UI: 600 ms debounce on amount changes, auto-refresh every 30 s while a quote is displayed, with a visible countdown.

Token amounts are resolved with real mint decimals via `getMint` (Phase 02 fix for SEC-03 — no hardcoded decimals in money math).

## Fees

- **Platform fee: 50 bps (0.5%)** on every swap, routed to the fee wallet via Jupiter's `feeAccount` + `platformFeeBps` mechanism. Configured in `src/lib/constants.ts`. The fee wallet must be registered at https://station.jup.ag as a referral account for collection to activate. The fee is visible in the quote/preview flow — it is not hidden.
- Solana network/priority fees are paid by the swapper and shown in the transaction preview.
- `platformFeeBps` is server-bounded to 0-1000 bps; the proxy never forwards an unbounded value.

## Slippage

Preset options: 0.5 / 1 / 2 / 3 / 5 percent (`SLIPPAGE_OPTIONS` in `constants.ts`), passed as `slippageBps` to the quote (validated `^\d{1,4}`).

## Signing & confirmation

- Signing happens exclusively in the user's wallet provider. The app holds no keys (see [ADR-007](ADRs/ADR-007-security-boundaries.md)).
- `wrapAndUnwrapSol`, `dynamicComputeUnitLimit`, and `prioritizationFeeLamports: 'auto'` are forwarded as an allowlisted subset only; unknown fields are never echoed upstream.

## Transaction preview

Before signing, the UI shows input/output amounts, minimum output after slippage, price impact, the platform fee, and route (via Jupiter quote fields).

## Networks

- **Default: devnet.** Mainnet requires explicit `NEXT_PUBLIC_NETWORK=mainnet-beta` (validated opt-in; see `src/lib/network/defaults.ts`).
- Quote/swap work on whatever network the wallet/RPC is configured for; the Jupiter API itself routes mainnet liquidity, so devnet swaps use devnet markets.

## Unsupported routes

| Route                              | Status                                                    |
| ---------------------------------- | --------------------------------------------------------- |
| Cross-chain / bridge swaps         | **unsupported** (MCP `bridge.*` tools are stubs)          |
| EVM swaps                          | **unsupported** (EVM adapter is a stub)                   |
| Sui / TON / other chains           | **unsupported**                                           |
| Server-side signing / auto-trading | **never supported** — the design forbids server-held keys |
