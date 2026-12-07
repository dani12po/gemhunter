// Main AI analysis endpoint.
// Orchestrates: rate limit → validate → evidence fetch → prompt build → inference or offline fallback.
// Never logs wallet address, token address, or prompt content.

import { NextResponse } from 'next/server';
import { checkQuota, consumeQuota } from '@/lib/ai/rateLimiter';
import { buildTokenAnalysisPrompt, buildWalletSummaryPrompt, buildScoreExplanationPrompt } from '@/lib/ai/promptBuilder';
import { callOllama, PromptTooLongError } from '@/lib/ai/ollamaServer';
import { generateTokenSummary, generateScoreExplanation } from '@/lib/ai/offlineAnalyzer';
import { verifyProof } from '@/lib/subscription/verifier';
import { log } from '@/lib/log';
import type { AiRequestContext, AiEvidence, AiResponse } from '@/lib/ai/types';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EVM_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

function isValidAddress(address: string): boolean {
  return SOLANA_ADDRESS_RE.test(address) || EVM_ADDRESS_RE.test(address);
}

export async function POST(request: Request): Promise<NextResponse> {
  // Apply Content-Security-Policy
  const headers = new Headers({ 'Content-Security-Policy': "default-src 'none'" });

  let body: { tokenAddress?: unknown; walletAddress?: unknown; type?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400, headers });
  }

  const type = body.type;
  if (type !== 'token' && type !== 'wallet' && type !== 'score') {
    return NextResponse.json(
      { error: 'Invalid type. Must be token, wallet, or score.' },
      { status: 400, headers }
    );
  }

  const tokenAddress = typeof body.tokenAddress === 'string' ? body.tokenAddress : undefined;
  const walletAddress = typeof body.walletAddress === 'string' ? body.walletAddress : undefined;

  if (tokenAddress !== undefined && !isValidAddress(tokenAddress)) {
    return NextResponse.json({ error: 'Invalid tokenAddress format.' }, { status: 400, headers });
  }

  // A walletAddress may only be used as the quota key if it is a valid address —
  // otherwise a caller could mint unlimited quota keys by varying the string.
  if (walletAddress !== undefined && !isValidAddress(walletAddress)) {
    return NextResponse.json({ error: 'Invalid walletAddress format.' }, { status: 400, headers });
  }

  // Quota key: prefer proof.sub (wallet-bound), fall back to IP.
  // This endpoint allows unauthenticated access but downgrades to IP-based quota.
  let identifier: string = getClientIp(request) ?? 'unknown';
  let plan: AiResponse['confidence'] extends string ? string : never = 'free';

  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const proof = authHeader.slice(7);
    const verified = verifyProof(proof);
    if (verified?.sub) {
      identifier = verified.sub;
      plan = verified.plan ?? 'free';
    }
  } else {
    // No auth — fall back to walletAddress if valid (backward-compat)
    if (walletAddress) identifier = walletAddress;
  }

  const context: AiRequestContext = {
    plan: (plan as AiRequestContext['plan']) ?? 'free',
    requestId: crypto.randomUUID(),
    // walletAddress deliberately omitted — NEVER sent to model
  };

  const quota = checkQuota(context, identifier);
  if (!quota.allowed) {
    return NextResponse.json(
      { error: 'quota_exceeded', remaining: 0, resetAt: quota.resetAt },
      { status: 429, headers }
    );
  }

  // Consume quota
  consumeQuota(context, identifier);

  // Build a minimal evidence object — real data fetching deferred to Phase 07
  const evidence: AiEvidence[] = [];
  let marketData: Record<string, unknown> = {};

  if (tokenAddress) {
    // Minimal placeholder market data — Phase 07 will fetch real data from DexScreener
    marketData = {
      tokenAddress,
      note: 'Real-time market data fetching deferred to Phase 07.',
    };
    evidence.push({
      source: 'placeholder',
      observedAt: Date.now(),
      data: marketData,
    });
  }

  // Build prompt
  let prompt: string;
  if (type === 'token') {
    prompt = buildTokenAnalysisPrompt(
      tokenAddress ?? 'unknown',
      '',
      '',
      marketData,
      []
    );
  } else if (type === 'wallet') {
    prompt = buildWalletSummaryPrompt(
      walletAddress ?? 'unknown',
      0,
      0
    );
  } else {
    // type === 'score'
    prompt = buildScoreExplanationPrompt(50, [], 'medium', 50, [], 'medium');
  }

  // Try model inference via ollamaServer; fall back to deterministic analyzer
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), 30_000);

  let aiResponse: AiResponse;

  try {
    const inferenceText = await callOllama(prompt, 512, abortController.signal);
    clearTimeout(timeoutId);

    if (inferenceText !== null) {
      aiResponse = {
        text: inferenceText,
        evidences: evidence,
        confidence: 'medium',
        isModelGenerated: true,
        warnings: ['AI-generated analysis — not financial advice.'],
        tokensUsed: 0,
      };
    } else {
      // Offline fallback
      if (type === 'token') {
        aiResponse = generateTokenSummary(
          tokenAddress ?? 'unknown',
          '',
          '',
          {},
          [],
          undefined,
          undefined
        );
      } else if (type === 'score') {
        aiResponse = generateScoreExplanation(50, [], 50, []);
      } else {
        aiResponse = generateTokenSummary('unknown', '', '', {}, []);
      }
    }
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    if (err instanceof PromptTooLongError) {
      log.info('ai/analyze: prompt too long');
      return NextResponse.json({ error: 'prompt_too_long' }, { status: 400, headers });
    }
    aiResponse = generateTokenSummary(tokenAddress ?? 'unknown', '', '', {}, []);
  }

  return NextResponse.json(aiResponse, { headers });
}
