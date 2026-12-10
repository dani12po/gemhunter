# Optional Self-Hosted Worker — GEM HUNTER

> **Status: NOT IMPLEMENTED.** This is a planning and architecture document.  
> No worker code exists in this repository. The document describes when a worker would be needed  
> and how to build/run one in the future.

Last updated: Phase 09 (2026-12-10)

---

## Why a Worker May Be Needed

Vercel serverless functions execute on-demand — they start when a request arrives and stop when the response is sent. This model works well for GEM HUNTER's current features:

- Token lookups: triggered by user navigation ✅
- Market data: fetched on request with short cache TTL ✅
- Swap quotes: triggered by user action ✅
- Auth challenges: triggered by wallet connection ✅

A **continuous background worker** would be needed for future features that require ongoing activity:

| Feature | Requires Worker |
|---|---|
| Continuous new token monitoring | Yes — poll DexScreener every N seconds |
| Webhook / alert delivery | Yes — maintain event subscription |
| Portfolio value tracking | Yes — periodic chain polling |
| Background indexing (wallet history) | Yes — walk transaction history |
| Smart-money wallet tracking | Yes — monitor multiple wallets continuously |
| Cross-chain event aggregation | Yes — multi-chain listeners |

**None of these are implemented today.** When implemented, they will require a worker or a managed job service.

---

## Worker Status Display Rule

> **If a worker is expected but not running: the UI must display this honestly.**

When continuous monitoring features are implemented, the application must:
1. Show a "Worker offline" or "Monitoring paused" indicator in the UI.
2. Never display stale monitoring data as fresh without a visible staleness timestamp.
3. Provide a clear path for the operator to restart the worker.

This follows the principle from `00_MASTER_ORCHESTRATOR.md`: *Worker berhenti = monitoring berhenti. UI harus menampilkan status itu secara jujur.*

---

## Architecture Template

When a worker is implemented, it should follow this configuration contract:

```typescript
interface WorkerConfig {
  // Where the worker sends its signed results
  workerEndpoint: string;        // e.g. "https://your-app.vercel.app/api/worker/ingest"
  
  // HMAC secret for signing outbound requests (prevents spoofing)
  signingSecret: string;         // 32+ char secret — never commit, use env var
  
  // What this worker instance does
  capabilities: WorkerCapability[];  // e.g. ['token-monitoring', 'portfolio-polling']
  
  // How often the worker checks in (health check interval in ms)
  healthCheckInterval: number;   // e.g. 30_000 (30 seconds)
  
  // Resource limits
  maxMemoryMb: number;           // e.g. 512
  maxConcurrentJobs: number;     // e.g. 10
  
  // Retry config
  retryMaxAttempts: number;      // e.g. 3
  retryBaseDelayMs: number;      // e.g. 1000 (doubles each attempt)
}

type WorkerCapability =
  | 'token-monitoring'
  | 'portfolio-polling'
  | 'alert-delivery'
  | 'wallet-indexing'
  | 'smart-money-tracking';
```

---

## Security Requirements for a Worker

Any implemented worker must:

1. **No private keys stored.** The worker never holds wallet private keys or seed phrases. It only reads on-chain data.
2. **Signed outbound requests.** All requests from worker to the app API must be HMAC-signed with `signingSecret`. The app verifies the signature before processing worker data.
3. **Scoped credentials.** The worker gets only the credentials it needs (RPC URL, signing secret). Not Pinata JWT, not subscription verifier secret.
4. **Graceful shutdown.** SIGTERM causes the worker to finish in-progress jobs and stop — no data loss, no dangling requests.
5. **Bounded memory.** Use streaming and pagination for indexing tasks. Do not accumulate unbounded in-memory arrays.
6. **Idempotent job processing.** Re-running a job produces the same result. Use job IDs/deduplication keys.
7. **No persistent DB required by default.** The worker can function without a database; results are pushed to the app's API. A local job queue file is acceptable if the owner later needs it.

---

## Running a Worker in the Future

When a worker implementation exists, it would run like this:

```bash
# Install dependencies
npm install

# Configure environment
cp .env.worker.example .env.worker
# Edit .env.worker: set WORKER_SIGNING_SECRET, APP_ENDPOINT, etc.

# Start the worker
node worker/index.mjs

# Or with PM2 for production
pm2 start worker/index.mjs --name gemhunter-worker
```

The worker would expose a local health endpoint (e.g. `http://localhost:3001/health`) and report its status to the main app's health API.

---

## Vercel Alternatives (Managed Jobs)

If always-on worker hosting is needed without self-hosting:

| Option | Notes |
|---|---|
| **Vercel Cron** (Pro plan) | Runs at scheduled intervals; not continuous; suitable for periodic polls |
| **Inngest** | Managed background jobs, durable functions; free tier available |
| **Railway** | Node.js worker on cheap always-on container |
| **Render** | Background worker on free/cheap tier |
| **Fly.io** | Small VM for worker; free tier available |

None of these are currently configured. This document serves as the decision starting point when continuous monitoring is scoped and prioritized.
