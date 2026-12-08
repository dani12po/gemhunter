# Installation Guide

Local setup, build, and test instructions for GEM HUNTER (Next.js 14 App Router, TypeScript).

## Prerequisites

| Requirement    | Verified value                |
| -------------- | ----------------------------- |
| Node.js        | 18+ (tested on v24.18.0)      |
| npm            | 9+ (tested on 11.16.0)        |
| Browser wallet | Phantom or Solflare extension |
| OS             | Windows / macOS / Linux       |

## 1. Clone and install

```bash
git clone <repo-url>
cd gemhunter
npm install
```

Note: the Windows install blocker from Phase 01 (SEC-06, `@stellar/stellar-sdk` postinstall via `wallet-adapter-wallets`) was fixed in Phase 08 by pruning to direct Phantom + Solflare adapters.

## 2. Environment setup

```bash
cp .env.local.example .env.local     # Windows: copy .env.local.example .env.local
```

The app runs with **no mandatory env vars** — defaults are devnet + public RPC endpoints. For anything beyond local development, see [CONFIGURATION.md](CONFIGURATION.md) for the full variable table.

Never commit `.env.local`.

## 3. Run in development

```bash
npm run dev
```

Open http://localhost:3000. Default network is **devnet** (mainnet requires explicit `NEXT_PUBLIC_NETWORK=mainnet-beta`).

## 4. Type-check

```bash
node node_modules/typescript/bin/tsc --noEmit
```

Verified result (Phase 09): exit code 0, no output.

## 5. Run tests

```bash
npx vitest run
```

Verified result (Phase 09): 7 test files, **97 tests passed**, ~5 s.

## 6. Production build

```bash
npm run build
```

Verified result (Phase 09): compiles successfully, 20 pages generated (10 API routes + 10 pages). If the build fails with `PageNotFoundError: Cannot find module for page: /api/ai/analyze`, delete the `.next` directory and rebuild — stale build cache.

## 7. Start production server (local)

```bash
npm run start
```

## 8. Optional: AI inference service

AI Research requires a self-hosted Ollama server (otherwise the app uses the deterministic offline fallback):

```bash
ollama pull llama3.2:3b
ollama serve
```

Set `OLLAMA_BASE_URL=http://localhost:11434` and `OLLAMA_MODEL=llama3.2:3b` in `.env.local`. Hardware requirements: [docs/AI_ARCHITECTURE.md](AI_ARCHITECTURE.md) section 8.

## Troubleshooting

| Symptom                                         | Fix                                                                               |
| ----------------------------------------------- | --------------------------------------------------------------------------------- |
| `bigint: Failed to load bindings` during build  | Harmless warning — pure-JS fallback is used; build still succeeds                 |
| Install fails on Windows                        | Ensure a recent npm; the Phase-01 blocker is resolved, open an issue if it recurs |
| Vite config native-loader warning during vitest | Harmless; set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress                |
| Upload logo returns 500                         | `PINATA_API_KEY` / `PINATA_SECRET_KEY` not set in `.env.local`                    |
