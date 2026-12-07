/**
 * AI Security Tests — T3 acceptance criteria (GH-S04).
 *
 * Tests:
 * (g) POST /api/ai/inference → 405 Method Not Allowed
 * (j) prompt > 8000 chars → PromptTooLongError thrown / callOllama rejects
 *      maxTokens 2000 → clamped to 1024
 */

import { describe, it, expect, vi } from 'vitest';
import { callOllama, PromptTooLongError } from '../ai/ollamaServer';

// ─── T3: /api/ai/inference POST removed ──────────────────────────────────────

describe('AI Security: inference endpoint', () => {
  it('AI-SEC-01: POST /api/ai/inference returns 405 (criterion g)', async () => {
    const { POST } = await import('../../app/api/ai/inference/route');
    const req = new Request('http://localhost/api/ai/inference', { method: 'POST' });
    const res = await POST();
    expect(res.status).toBe(405);
    const data = (await res.json()) as Record<string, unknown>;
    expect(String(data.error)).toContain('/api/ai/analyze');
  });

  it('AI-SEC-02: GET /api/ai/inference returns { available } without model info', async () => {
    // Mock fetch so Ollama health check returns ok
    const mockFetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) })) as unknown as typeof fetch;
    vi.stubGlobal('fetch', mockFetch);
    try {
      const { GET } = await import('../../app/api/ai/inference/route');
      const req = new Request('http://localhost/api/ai/inference', { method: 'GET' });
      const res = await GET(req);
      expect(res.status).toBe(200);
      const data = (await res.json()) as Record<string, unknown>;
      expect(typeof data.available).toBe('boolean');
      // Must NOT expose modelId (GH-S04: health check only returns available)
      expect(data).not.toHaveProperty('modelId');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

// ─── T3: callOllama validation ────────────────────────────────────────────────

describe('AI Security: callOllama validation', () => {
  it('AI-SEC-03: prompt > 8000 chars throws PromptTooLongError (criterion j)', async () => {
    const longPrompt = 'A'.repeat(8001);
    const controller = new AbortController();
    await expect(callOllama(longPrompt, 512, controller.signal)).rejects.toThrow(PromptTooLongError);
  });

  it('AI-SEC-04: maxTokens 2000 is clamped to 1024', async () => {
    // Mock fetch to capture the request body
    let capturedBody: string | null = null;
    const mockFetch = vi.fn(async (_url: unknown, opts: RequestInit) => {
      capturedBody = opts.body as string;
      return { ok: true, status: 200, json: async () => ({ response: 'ok' }) };
    }) as unknown as typeof fetch;
    vi.stubGlobal('fetch', mockFetch);

    try {
      const controller = new AbortController();
      await callOllama('short prompt', 2000, controller.signal);
      expect(capturedBody).not.toBeNull();
      const parsed = JSON.parse(capturedBody!) as { options: { num_predict: number } };
      expect(parsed.options.num_predict).toBe(1024);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('AI-SEC-05: maxTokens 0 is clamped to 1 (lower bound)', async () => {
    let capturedBody: string | null = null;
    const mockFetch = vi.fn(async (_url: unknown, opts: RequestInit) => {
      capturedBody = opts.body as string;
      return { ok: true, status: 200, json: async () => ({ response: 'ok' }) };
    }) as unknown as typeof fetch;
    vi.stubGlobal('fetch', mockFetch);

    try {
      const controller = new AbortController();
      await callOllama('short prompt', 0, controller.signal);
      const parsed = JSON.parse(capturedBody!) as { options: { num_predict: number } };
      expect(parsed.options.num_predict).toBe(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('AI-SEC-06: prompt exactly 8000 chars is accepted (boundary)', async () => {
    const exactPrompt = 'B'.repeat(8000);
    const mockFetch = vi.fn(async () => ({
      ok: true, status: 200, json: async () => ({ response: 'ok' }),
    })) as unknown as typeof fetch;
    vi.stubGlobal('fetch', mockFetch);
    try {
      const controller = new AbortController();
      const result = await callOllama(exactPrompt, 512, controller.signal);
      expect(result).toBe('ok');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
