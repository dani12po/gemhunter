# AI Architecture — GEM HUNTER

## 1. Overview

GEM HUNTER's AI module runs entirely on infrastructure the operator controls. There are no calls to OpenAI, Anthropic, Cohere, or any third-party AI API. All inference goes through a self-hosted [Ollama](https://ollama.com/) server proxied through a Next.js Route Handler (`/api/ai/inference`). When Ollama is unavailable, the system falls back to a deterministic rule-based analyzer — the user always receives a response.

**Honest disclosure:** this module uses Ollama plus open-source LLMs. There are no proprietary "GEM HUNTER models." The models are standard open-source weights.

---

## 2. Inference Modes

| Mode                        | Trigger                                              | Latency (est.)               | RAM/VRAM needed                      |
| --------------------------- | ---------------------------------------------------- | ---------------------------- | ------------------------------------ |
| **Server (Ollama)**         | `OLLAMA_BASE_URL` reachable, `/api/tags` returns 200 | 2–15 s (depends on hardware) | 8 GB RAM (CPU), or 4–8 GB VRAM (GPU) |
| **Offline (deterministic)** | Ollama unreachable or health check fails             | < 5 ms                       | None — pure JS                       |

The browser never contacts Ollama directly. The Next.js server acts as the only proxy.

The `inferenceClient.ts` module has a `TODO` comment marking where WebLLM / in-browser local inference would be wired (deferred — requires `@mlc-ai/web-llm` and browser WebGPU support verification).

---

## 3. AI Pipeline

```
User request (POST /api/ai/analyze)
  │
  ├─ 1. Rate limit check (server-side in-memory, UTC midnight reset)
  │       └─ 429 if quota exceeded
  │
  ├─ 2. Input validation (address regex, type enum)
  │
  ├─ 3. Build AiRequestContext (requestId = crypto.randomUUID())
  │
  ├─ 4. Evidence assembly
  │       └─ Phase 07 will add DexScreener fetch here
  │
  ├─ 5. Prompt construction (promptBuilder.ts)
  │       └─ All token metadata sanitized via InputSanitizer
  │
  ├─ 6. Inference attempt (inferenceClient → /api/ai/inference → Ollama)
  │       └─ 30 s timeout
  │
  └─ 7. Response assembly
          ├─ Model available → AiResponse { isModelGenerated: true }
          └─ Model unavailable → offlineAnalyzer → AiResponse { isModelGenerated: false }
```

---

## 4. Rate Limits and Quotas

| Plan    | Requests/day | Reset        |
| ------- | ------------ | ------------ |
| free    | 3            | UTC midnight |
| starter | 20           | UTC midnight |
| pro     | 100          | UTC midnight |
| elite   | 400          | UTC midnight |

Enforcement is server-side in the Route Handler, using an in-memory `Map`. Quota state is reset on server restart and is not shared across serverless instances — a persistent quota store (via MCP gateway) is planned for Phase 07.

---

## 5. Safety and Security

### Prompt injection prevention

All token metadata and user inputs pass through `InputSanitizer.sanitize()` before being embedded in prompts. The sanitizer:

- Strips HTML tags
- Removes control characters (0x00–0x1F, 0x7F), including newlines
- Removes known injection trigger phrases: `ignore previous instructions`, `system:`, `user:`, `assistant:`, `[INST]`, `<<SYS>>`, etc.
- Truncates to a configurable maximum length (default 500 chars)

The system instruction at the top of every prompt reads:

> You are a crypto analytics assistant. Never predict prices, never recommend buying or selling. Cite only the provided data. If asked about anything outside the provided evidence, say you don't have that information.

### Additional controls

- Wallet addresses are used only as quota keys — they are **never** sent to the model
- Prompt content is never logged server-side
- Token data from on-chain sources is treated as untrusted input (passed through sanitizer before prompt inclusion)
- The inference proxy strips internal error details before returning to the client (no stack traces, no server paths)
- All responses include the disclaimer: "AI-generated analysis — not financial advice."

---

## 6. Evidence Grounding

Every AI response cites the data sources and timestamps used to build the prompt (`AiEvidence[]`). The model is instructed to cite only provided data and to explicitly decline questions outside the provided evidence. Training-data knowledge is not presented as fact.

---

## 7. Model Licensing

| Model                           | License                                                        | Notes                                                  |
| ------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------ |
| Llama 3.2 3B                    | [Meta Llama License](https://llama.meta.com/llama3_2/license/) | Review for commercial use — per-user threshold applies |
| Mistral 7B Instruct v0.3        | Apache 2.0                                                     | Permissive; suitable for commercial use                |
| Phi-3 Mini 4K (future, browser) | MIT (Microsoft)                                                | Deferred — WebLLM not yet implemented                  |
| Qwen2 0.5B (future, browser)    | Apache 2.0                                                     | Deferred — WebLLM not yet implemented                  |

The operator is responsible for verifying that the chosen model's license permits their specific use case before production deployment.

---

## 8. Deployment Guide

### Environment variables (server-side only, never in client bundle)

| Variable          | Default                  | Description                        |
| ----------------- | ------------------------ | ---------------------------------- |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Base URL of the Ollama HTTP server |
| `OLLAMA_MODEL`    | `llama3.2:3b`            | Model to use for generation        |

### Recommended hardware

| Configuration                 | Minimum spec             |
| ----------------------------- | ------------------------ |
| CPU-only (llama3.2:3b)        | 16 GB RAM, modern x86-64 |
| GPU-accelerated (llama3.2:3b) | 4 GB VRAM                |
| GPU-accelerated (llama3 8B)   | 8 GB VRAM                |

### Startup steps

1. Install Ollama: `https://ollama.com/download`
2. Pull a model: `ollama pull llama3.2:3b`
3. Start Ollama (it auto-starts on most installs): `ollama serve`
4. Set `OLLAMA_BASE_URL=http://localhost:11434` in `.env.local`
5. Optionally set `OLLAMA_MODEL=llama3.2:3b`
6. Start the Next.js app: `npm run dev`

The app will display **server** mode in the status bar when Ollama is reachable, **offline** when it is not.

---

## 9. Cost and Quality Notes

- **Token budget per request:** 512 tokens for summarization (configurable via the `maxTokens` parameter)
- **Caching:** not currently implemented; each request is a fresh inference call
- **Overload behavior:** if Ollama times out or returns non-200, the request falls back to the deterministic offline analyzer with no user-visible failure
- **Quality gap:** the offline analyzer produces templated prose. Model-generated summaries will be more natural but depend on Ollama availability

---

## 10. Benchmark Placeholder

The following metrics should be measured after deployment on target hardware and filled in here:

- Tokens per second (generation throughput)
- Time-to-first-token latency (p50, p95)
- Maximum concurrent users before latency degrades past 15 s
- Accuracy delta between offline fallback and model output on a test set of known tokens

Benchmark results are not included here because they depend on hardware and model choice.

---

## 11. Known Limitations

- In-browser WebLLM inference is not yet implemented (marked `TODO` in `inferenceClient.ts`)
- Streaming responses are not supported (single-shot `stream: false`)
- Quota enforcement is in-memory — not durable across restarts or serverless instances
- Real-time market data fetching inside `/api/ai/analyze` is deferred to Phase 07 (placeholder evidence used)
- Model knowledge has a training cutoff; on-chain events after that date are not known to the model
