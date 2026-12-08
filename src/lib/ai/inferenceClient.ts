// Inference client — calls the Next.js /api/ai/inference proxy.
// No WebLLM, no external AI SDKs. Uses fetch() built-in only.
// TODO: WebLLM local browser inference — requires installing @mlc-ai/web-llm package and WebGPU support check.

import type { AiCapabilities } from './types';

interface OllamaHealthResponse {
  available: boolean;
  modelId?: string;
}

interface OllamaInferenceResponse {
  response?: string;
  error?: string;
}

/** Check whether the inference proxy is reachable and return capabilities. */
export async function getCapabilities(): Promise<AiCapabilities> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch('/api/ai/inference', { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!res.ok) {
      return {
        mode: 'offline',
        modelId: null,
        maxContextTokens: 0,
        status: 'unavailable',
        unavailableReason: `Inference proxy returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as OllamaHealthResponse;

    if (!data.available) {
      return {
        mode: 'offline',
        modelId: null,
        maxContextTokens: 0,
        status: 'unavailable',
        unavailableReason: 'Ollama server not running',
      };
    }

    return {
      mode: 'server',
      modelId: data.modelId ?? null,
      maxContextTokens: 4096,
      status: 'ready',
    };
  } catch {
    clearTimeout(timeoutId);
    return {
      mode: 'offline',
      modelId: null,
      maxContextTokens: 0,
      status: 'unavailable',
      unavailableReason: 'Inference proxy unreachable',
    };
  }
}

/**
 * Run inference via the server proxy.
 * Returns the generated text, or null if the server is unavailable or errored.
 * Never throws — callers must fall back to offlineAnalyzer when null is returned.
 */
export async function runInference(
  prompt: string,
  maxTokens: number,
  signal: AbortSignal,
): Promise<string | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  // Respect caller's abort signal too
  const onCallerAbort = () => controller.abort();
  signal.addEventListener('abort', onCallerAbort, { once: true });

  try {
    const res = await fetch('/api/ai/inference', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, maxTokens }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    signal.removeEventListener('abort', onCallerAbort);

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as OllamaInferenceResponse;
    if (data.error || !data.response) {
      return null;
    }

    return data.response;
  } catch {
    clearTimeout(timeoutId);
    signal.removeEventListener('abort', onCallerAbort);
    return null;
  }
}
