/**
 * ollamaServer — server-only Ollama HTTP client (GH-S04).
 *
 * This module is the ONLY place that talks to Ollama directly.
 * Rules:
 * - Never log prompt content or response content.
 * - Validate prompt length before sending (throws if > 8000 chars).
 * - Clamp maxTokens to [1, 1024].
 * - Timeout via caller-supplied AbortSignal (30 s recommended).
 */

import { log } from '../log';

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? 'llama3.2:3b';

const MAX_PROMPT_LENGTH = 8_000;
const MAX_TOKENS_MIN = 1;
const MAX_TOKENS_MAX = 1_024;

export class PromptTooLongError extends Error {
  constructor(length: number) {
    super(`Prompt length ${length} exceeds maximum of ${MAX_PROMPT_LENGTH} characters`);
    this.name = 'PromptTooLongError';
  }
}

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

/**
 * Call Ollama and return the generated text, or null if unavailable.
 * Throws PromptTooLongError when prompt.length > 8000.
 * Never throws for network errors — returns null instead.
 */
export async function callOllama(
  prompt: string,
  maxTokens: number,
  signal: AbortSignal,
): Promise<string | null> {
  if (prompt.length > MAX_PROMPT_LENGTH) {
    throw new PromptTooLongError(prompt.length);
  }

  const clampedTokens = Math.max(MAX_TOKENS_MIN, Math.min(MAX_TOKENS_MAX, maxTokens));

  const body: OllamaGenerateRequest = {
    model: OLLAMA_MODEL,
    prompt,
    stream: false,
    options: { num_predict: clampedTokens },
  };

  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });

    if (!res.ok) {
      log.info('ollama-generate: non-OK response');
      return null;
    }

    const data = (await res.json()) as OllamaGenerateResponse;
    if (!data.response) {
      log.info('ollama-generate: empty response field');
      return null;
    }

    return data.response;
  } catch (err: unknown) {
    const name = err instanceof Error ? err.name : 'UnknownError';
    log.info(`ollama-generate: request failed (${name})`);
    return null;
  }
}

/**
 * Check whether Ollama is reachable. Returns true/false only — never leaks model info.
 */
export async function checkOllamaHealth(): Promise<boolean> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5_000);

  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return res.ok;
  } catch {
    clearTimeout(timeoutId);
    return false;
  }
}
