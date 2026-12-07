// Server-side proxy to Ollama.
// The browser never calls Ollama directly — all requests go through this route.
// No prompt content or token data is logged.

import { NextResponse } from 'next/server';

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? 'llama3.2:3b';

interface OllamaGenerateRequest {
  model: string;
  prompt: string;
  stream: boolean;
  options: { num_predict: number };
}

interface OllamaGenerateResponse {
  response?: string;
  eval_count?: number;
  [key: string]: unknown;
}

/** GET — lightweight health check: is Ollama reachable? */
export async function GET(): Promise<NextResponse> {
  console.log('[ai/inference] Health check request received');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      console.log(`[ai/inference] Health check: Ollama returned ${res.status}`);
      return NextResponse.json({ available: false });
    }

    console.log('[ai/inference] Health check: Ollama available');
    return NextResponse.json({ available: true, modelId: OLLAMA_MODEL });
  } catch {
    clearTimeout(timeoutId);
    console.log('[ai/inference] Health check: Ollama unreachable');
    return NextResponse.json({ available: false });
  }
}

/** POST — forward inference request to Ollama. */
export async function POST(request: Request): Promise<NextResponse> {
  console.log('[ai/inference] Inference request received');

  let prompt: string;
  let maxTokens: number;

  try {
    const body = (await request.json()) as { prompt?: unknown; maxTokens?: unknown };
    if (typeof body.prompt !== 'string' || body.prompt.length === 0) {
      return NextResponse.json({ error: 'Invalid request: prompt is required' }, { status: 400 });
    }
    prompt = body.prompt;
    maxTokens = typeof body.maxTokens === 'number' && body.maxTokens > 0 ? body.maxTokens : 512;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const ollamaBody: OllamaGenerateRequest = {
    model: OLLAMA_MODEL,
    prompt,
    stream: false,
    options: { num_predict: maxTokens },
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ollamaBody),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      console.log(`[ai/inference] Ollama returned ${res.status}`);
      return NextResponse.json(
        { error: 'AI model unavailable', reason: 'Ollama server not running' },
        { status: 503 }
      );
    }

    const data = (await res.json()) as OllamaGenerateResponse;
    console.log('[ai/inference] Inference response received');

    return NextResponse.json({
      response: data.response ?? '',
      eval_count: data.eval_count ?? 0,
    });
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    // Distinguish connection refused from other errors without leaking details
    const isConnRefused =
      err instanceof Error &&
      (err.message.includes('ECONNREFUSED') ||
        err.message.includes('fetch failed') ||
        err.name === 'AbortError');

    console.log(`[ai/inference] Inference failed: ${isConnRefused ? 'connection refused or timeout' : 'unknown error'}`);

    return NextResponse.json(
      { error: 'AI model unavailable', reason: 'Ollama server not running' },
      { status: 503 }
    );
  }
}
