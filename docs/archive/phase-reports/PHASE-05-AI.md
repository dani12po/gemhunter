# Phase 05 — Native AI Intelligence

## Summary

Phase 05 adds a complete AI inference layer to GEM HUNTER with zero external AI library dependencies. All inference runs through a self-hosted Ollama proxy or falls back to a deterministic offline analyzer. The implementation covers server-side rate limiting, input sanitization against prompt injection, a full UI research page, and 14 new unit tests.

---

## Architecture Decisions

### Zero external AI library policy

No `@openai`, `@anthropic`, `langchain`, `cohere`, or any AI provider package was added. All network calls use the platform's built-in `fetch()`. This keeps the dependency tree clean and allows the application to run without any AI service if Ollama is not configured.

### Offline-first design

The offline deterministic analyzer (`offlineAnalyzer.ts`) is not a stub — it generates human-readable prose from structured market and risk data. Users always get a response, even without Ollama.

### Proxy pattern for Ollama

The browser never calls `localhost:11434` directly. The Next.js Route Handler (`/api/ai/inference`) is the only entry point to Ollama. This keeps the Ollama URL a server-only secret and prevents CORS issues.

### In-memory rate limiter

The quota store uses a module-level `Map` with UTC midnight daily resets. This is intentionally simple for Phase 05. Phase 07 will migrate to a durable store via the MCP gateway.

---

## Files Created

| File                                | Purpose                                                                                  |
| ----------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/lib/ai/types.ts`               | Core type definitions (AiPlan, AiRequestContext, AiEvidence, AiResponse, AiCapabilities) |
| `src/lib/ai/rateLimiter.ts`         | In-memory per-identifier daily quota (free=3, starter=20, pro=100, elite=400)            |
| `src/lib/ai/promptBuilder.ts`       | Prompt construction + InputSanitizer for injection prevention                            |
| `src/lib/ai/offlineAnalyzer.ts`     | Deterministic fallback analyzer (isModelGenerated: false)                                |
| `src/lib/ai/inferenceClient.ts`     | fetch()-based client for /api/ai/inference proxy                                         |
| `src/app/api/ai/inference/route.ts` | Ollama server proxy (GET health, POST generate)                                          |
| `src/app/api/ai/analyze/route.ts`   | Main analysis endpoint with rate limiting, validation, fallback                          |
| `src/app/ai-research/page.tsx`      | Client UI: token input, analysis type, response display, status bar                      |
| `src/lib/__tests__/ai.test.ts`      | 14 unit tests across rateLimiter, InputSanitizer, offlineAnalyzer                        |
| `docs/AI_ARCHITECTURE.md`           | Full architecture document                                                               |

## Files Modified

| File                            | Change                       |
| ------------------------------- | ---------------------------- |
| `docs/IMPLEMENTATION_STATUS.md` | Phase 05 row updated to DONE |

---

## Model Cards

| Model                    | License                                                        | Use                                           |
| ------------------------ | -------------------------------------------------------------- | --------------------------------------------- |
| Llama 3.2 3B             | [Meta Llama License](https://llama.meta.com/llama3_2/license/) | Default Ollama model; review commercial terms |
| Mistral 7B Instruct v0.3 | Apache 2.0                                                     | Alternative; permissive for commercial use    |
| Phi-3 Mini 4K            | MIT (Microsoft)                                                | Future browser local inference                |
| Qwen2 0.5B               | Apache 2.0                                                     | Future browser local inference                |

---

## Test Results

```
 ✓ src/lib/__tests__/ai.test.ts (14 tests) 137ms
   ✓ rateLimiter (3)
     ✓ free plan allows 3 requests then rejects 4th
     ✓ starter plan allows 20 requests
     ✓ daily reset at UTC midnight
   ✓ InputSanitizer (7)
     ✓ strips HTML tags from token name
     ✓ strips newlines from token metadata
     ✓ truncates symbol exceeding 50 chars
     ✓ removes prompt injection patterns
     ✓ strips script tags
     ✓ truncates to 2000 chars default
     ✓ preserves normal query text
   ✓ offlineAnalyzer (4)
     ✓ generateTokenSummary returns AiResponse with isModelGenerated=false
     ✓ generateTokenSummary text is non-empty and contains disclaimer
     ✓ generateScoreExplanation includes score values in output
     ✓ generateScoreExplanation returns valid confidence

 Test Files  4 passed (4)
      Tests  38 passed (38)   (all phases combined)
```

---

## Build Results

```
✓ Compiled successfully
✓ Linting and checking validity of types
✓ Generating static pages (13/13)
✓ Collecting build traces

/ai-research    2.82 kB    92 kB    (static)
/api/ai/analyze   0 B       0 B    (dynamic)
/api/ai/inference 0 B       0 B    (dynamic)
```

`tsc --noEmit`: 0 errors  
`npm run build`: 0 errors, 0 new warnings (pre-existing warnings from `@reown/appkit` are unchanged)

---

## Safety Decisions and Prompt Injection Mitigations

1. **InputSanitizer** applied to all on-chain data before prompt inclusion — strips HTML, control chars, and injection trigger phrases
2. **System instruction** at the top of every prompt: no price predictions, no buy/sell recommendations, cite only provided data
3. **Wallet address** used only as a quota key — never included in the model prompt
4. **No logging of prompt content** or token addresses in server-side route handlers
5. **Content-Security-Policy** header set to `default-src 'none'` on all AI API responses
6. **Internal error details** stripped from client responses (no stack traces, no internal paths)

---

## Known Limitations

- **Ollama must be installed separately** by the operator; it is not bundled with the application
- **Llama license**: the Meta Llama license must be reviewed for commercial use — a per-user threshold applies. Operators must verify compliance before production deployment
- **Quota enforcement is in-memory**: not durable across server restarts or across serverless function instances. Migration to persistent storage is planned for Phase 07
- **No WebLLM/local browser inference**: deferred. The code has a `TODO` comment in `inferenceClient.ts`; implementing it requires installing `@mlc-ai/web-llm` and verifying WebGPU support across target browsers
- **No streaming responses**: all inference uses `stream: false`. Streaming UI would require a different response protocol
- **Real data fetching in `/api/ai/analyze`**: the endpoint currently uses placeholder evidence. Phase 07 will wire in actual DexScreener API calls
- **No wallet connection required**: the Phase 05 UI does not gate access on wallet connection. Phase 06 will wire subscription plan detection

---

## Next Steps

- **Phase 06**: wire subscription plan detection into `AiRequestContext.plan` so paid plans get higher quotas automatically
- **Phase 07**: replace placeholder evidence in `/api/ai/analyze` with real DexScreener + on-chain data fetching; migrate quota store to MCP gateway
- **Future**: implement WebLLM browser-local inference after hardware compatibility survey
