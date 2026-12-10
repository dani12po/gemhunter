// Main AI analysis endpoint.
// Orchestrates: rate limit → validate → evidence fetch → prompt build → inference or offline fallback.
// Never logs wallet address, token address, or prompt content.

import { NextResponse } from 'next/server';
import { checkQuota, consumeQuota } from '@/lib/ai/rateLimiter';
import {
  buildTokenAnalysisPrompt,
  buildWalletSummaryPrompt,
  buildScoreExplanationPrompt,
} from '@/lib/ai/promptBuilder';
import { callOllama, PromptTooLongError } from '@/lib/ai/ollamaServer';
import { generateTokenSummary, generateScoreExplanation } from '@/lib/ai/offlineAnalyzer';
import { verifyProof } from '@/lib/subscription/verifier';
import { fetchPairsBatch, normalizePairToToken } from '@/lib/market/dexscreener';
import { hitungSkor, deteksiRedFlag } from '@/lib/scoring';
import { log } from '@/lib/log';
import { getRequestId } from '@/lib/api/respond';
import { getClientIp } from '@/lib/security/rateLimit';
import type { AiRequestContext, AiEvidence, AiResponse } from '@/lib/ai/types';

export const runtime = 'nodejs';

const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EVM_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
// DexScreener pair lookup accepts base58 with optional pump suffix
const LOOKUP_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,48}(pump)?$/i;

function isValidAddress(address: string): boolean {
  return SOLANA_ADDRESS_RE.test(address) || EVM_ADDRESS_RE.test(address);
}

/**
 * Fetch real market evidence for a token address via the DexScreener data layer
 * (server-side, cached). Returns null when no pair data exists.
 */
async function fetchTokenEvidence(
  tokenAddress: string,
): Promise<{
  marketData: Record<string, number | string>;
  riskFindings: Array<{ id: string; severity: string; title: string; description: string }>;
  opportunityScore: number;
  riskScore: number;
} | null> {
  if (!LOOKUP_ADDRESS_RE.test(tokenAddress)) return null;

  const pairsMap = await fetchPairsBatch([tokenAddress]);
  const pairs = pairsMap.get(tokenAddress.toLowerCase()) ?? [];
  if (pairs.length === 0) return null;

  const pair = pairs.sort((a, b) => (b.volume?.h24 ?? 0) - (a.volume?.h24 ?? 0))[0];
  const token = normalizePairToToken(
    { chainId: 'solana', tokenAddress },
    pair,
    false,
  );

  // Mirror the /api/market/token shape expected by the scoring functions
  const scored = {
    ...token,
    nama: token.name,
    simbol: token.symbol,
    top10HolderPercent: null,
    holders: null,
    skor: 0,
    gemScore: 'NORMAL',
    redFlags: [] as string[],
  };
  scored.skor = hitungSkor(scored);
  scored.redFlags = deteksiRedFlag(scored, null);

  const marketData = {
    priceUsd: Number(pair.priceUsd ?? 0) || token.harga,
    liquidity: token.liquidity,
    volume24h: token.volume24h,
    priceChange24h: token.priceChange24h,
    priceChange1h: token.priceChange1h,
    marketCap: token.marketCap,
    ageHours: token.ageHours,
    txCount24h: token.txCount24h,
    buys24h: token.buys24h,
    sells24h: token.sells24h,
    symbol: token.symbol,
    name: token.name,
  };

  const riskFindings = scored.redFlags.map((flag, i) => ({
    id: `redflag-${i}`,
    severity: flag.includes('CRITICAL') || flag.includes('critical') ? 'high' : 'medium',
    title: String(flag).slice(0, 80),
    description: 'Detected by the deterministic red-flag scanner (DexScreener data).',
  }));

  // Risk score heuristic: red flags map to a 0–100 scale (more flags = higher risk).
  const riskScore = Math.min(100, scored.redFlags.length * 20);

  return { marketData, riskFindings, opportunityScore: scored.skor, riskScore };
}

export async function POST(request: Request): Promise<NextResponse> {
  // Apply Content-Security-Policy
  const headers = new Headers({ 'Content-Security-Policy': "default-src 'none'", 'X-Content-Type-Options': 'nosniff' });
  const requestId = getRequestId(request);
  headers.set('X-Request-Id', requestId);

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
      { status: 400, headers },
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
  // GH-A01: use getClientIp() with explicit trust model (not naive x-forwarded-for[0]).
  // GH-A02: if Bearer is present but invalid/expired → reject 401; never downgrade silently.
  let identifier: string = getClientIp(request) ?? 'unknown';
  let plan: AiRequestContext['plan'] = 'free';

  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const proof = authHeader.slice(7);
    const verified = verifyProof(proof);
    if (!verified || !verified.sub) {
      // Invalid or expired proof — reject with 401 (GH-A02)
      return NextResponse.json(
        { error: 'invalid_or_expired_proof' },
        { status: 401, headers },
      );
    }
    identifier = verified.sub;
    plan = verified.plan ?? 'free';
  }
  // No auth header → use IP quota only. walletAddress body is NOT used as quota key (GH-A02).

  const context: AiRequestContext = {
    plan,
    requestId: crypto.randomUUID(),
    // walletAddress deliberately omitted — NEVER sent to model
  };

  const quota = await checkQuota(context, identifier);
  if (!quota.allowed) {
    return NextResponse.json(
      { error: 'quota_exceeded', remaining: 0, resetAt: quota.resetAt },
      { status: 429, headers },
    );
  }

  // Consume quota — remaining AFTER this request
  await consumeQuota(context, identifier);
  const remainingAfter = Math.max((await checkQuota(context, identifier)).remaining, 0);

  // ── Evidence assembly (real market data, GH-F10/KNOWN_LIMITATIONS #13-14) ──
  const evidence: AiEvidence[] = [];
  let marketData: Record<string, unknown> = {};
  let riskFindings: Array<{ id: string; severity: string; title: string; description: string }> =
    [];
  let opportunityScore = 50;
  let riskScore = 50;
  let tokenName = '';
  let tokenSymbol = '';

  if (tokenAddress) {
    try {
      const fetched = await fetchTokenEvidence(tokenAddress);
      if (fetched) {
        marketData = fetched.marketData;
        riskFindings = fetched.riskFindings;
        opportunityScore = fetched.opportunityScore;
        riskScore = fetched.riskScore;
        tokenName = String(fetched.marketData.name ?? '');
        tokenSymbol = String(fetched.marketData.symbol ?? '');
        evidence.push({
          source: 'dexscreener',
          observedAt: Date.now(),
          data: { ...fetched.marketData, opportunityScore: fetched.opportunityScore },
        });
      } else {
        evidence.push({
          source: 'dexscreener',
          observedAt: Date.now(),
          data: { tokenAddress, note: 'No pair data found for this address.' },
        });
      }
    } catch {
      // Upstream failure — record the attempt, keep analysis deterministic
      evidence.push({
        source: 'dexscreener',
        observedAt: Date.now(),
        data: { tokenAddress, note: 'Market data fetch failed.' },
      });
    }
  } else if (type === 'wallet') {
    evidence.push({
      source: 'rpc',
      observedAt: Date.now(),
      data: { walletCounted: walletAddress ? 'present' : 'absent' },
    });
  } else {
    evidence.push({
      source: 'scanner',
      observedAt: Date.now(),
      data: { note: 'Score explanation derived from the scanner scoring model.' },
    });
  }

  // Build prompt
  let prompt: string;
  if (type === 'token') {
    prompt = buildTokenAnalysisPrompt(
      tokenAddress ?? 'unknown',
      tokenName,
      tokenSymbol,
      marketData,
      riskFindings,
    );
  } else if (type === 'wallet') {
    prompt = buildWalletSummaryPrompt(walletAddress ?? 'unknown', 0, 0);
  } else {
    // type === 'score'
    prompt = buildScoreExplanationPrompt(
      opportunityScore,
      riskFindings.map((f) => f.title),
      'medium',
      riskScore,
      riskFindings.map((f) => f.title),
      'medium',
    );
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
        quotaRemaining: remainingAfter,
        quotaResetAt: quota.resetAt,
        evidenceSources: evidence.map((e) => e.source),
        promptVersion: '2',
        generatedAt: Date.now(),
      };
    } else {
      // Offline fallback — deterministic rules over the SAME real evidence
      if (type === 'token') {
        aiResponse = {
          ...generateTokenSummary(
            tokenAddress ?? 'unknown',
            tokenName,
            tokenSymbol,
            {
              priceUsd: Number(marketData.priceUsd ?? 0) || undefined,
              liquidity: Number(marketData.liquidity ?? 0) || undefined,
              volume24h: Number(marketData.volume24h ?? 0) || undefined,
              priceChange24h: Number(marketData.priceChange24h ?? 0),
            },
            riskFindings,
            opportunityScore,
            riskScore,
          ),
          evidences: evidence,
          quotaRemaining: remainingAfter,
          quotaResetAt: quota.resetAt,
          evidenceSources: evidence.map((e) => e.source),
          promptVersion: '2',
          generatedAt: Date.now(),
        };
      } else if (type === 'score') {
        aiResponse = {
          ...generateScoreExplanation(
            opportunityScore,
            riskFindings.map((f) => f.title),
            riskScore,
            riskFindings.map((f) => f.title),
          ),
          evidences: evidence,
          quotaRemaining: remainingAfter,
          quotaResetAt: quota.resetAt,
          evidenceSources: evidence.map((e) => e.source),
          promptVersion: '2',
          generatedAt: Date.now(),
        };
      } else {
        aiResponse = {
          ...generateTokenSummary('unknown', '', '', {}, []),
          evidences: evidence,
          quotaRemaining: remainingAfter,
          quotaResetAt: quota.resetAt,
          evidenceSources: evidence.map((e) => e.source),
          promptVersion: '2',
          generatedAt: Date.now(),
        };
      }
    }
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    if (err instanceof PromptTooLongError) {
      log.info('ai/analyze: prompt too long');
      return NextResponse.json({ error: 'prompt_too_long' }, { status: 400, headers });
    }
    aiResponse = {
      ...generateTokenSummary(tokenAddress ?? 'unknown', tokenName, tokenSymbol, {}, []),
      evidences: evidence,
      quotaRemaining: remainingAfter,
      quotaResetAt: quota.resetAt,
      evidenceSources: evidence.map((e) => e.source),
      promptVersion: '2',
      generatedAt: Date.now(),
    };
  }

  return NextResponse.json(aiResponse, { headers });
}
