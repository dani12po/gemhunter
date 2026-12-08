/**
 * Swap quote fetching (pure — unit tested with a mocked fetch).
 *
 * Talks to our server proxy /api/jupiter/quote. The client NEVER sends
 * platformFeeBps / feeAccount — the server derives those from env (GH-S03).
 */

export interface SwapQuote {
  inputMint: string;
  inAmount: string;
  outputMint: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: string;
  slippageBps: number;
  priceImpactPct: string;
  routePlan: Array<{ swapInfo?: { label?: string } }>;
  contextSlot?: number;
  timeTaken?: number;
  /** Injected by our server route: true when a platform fee was applied */
  feesApplied?: boolean;
}

export interface SwapQuoteParams {
  inputMint: string;
  outputMint: string;
  /** Raw amount in smallest units (integer string) */
  rawAmount: string;
  /** 0–10000; when omitted the server default applies */
  slippageBps?: number;
}

/** Builds the quote URL — exported for tests. */
export function buildQuoteUrl(params: SwapQuoteParams): string {
  const qs = new URLSearchParams({
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    amount: params.rawAmount,
  });
  if (params.slippageBps !== undefined) {
    qs.set('slippageBps', String(params.slippageBps));
  }
  // NOTE: no platformFeeBps / feeAccount here — server-side only (GH-S03).
  return `/api/jupiter/quote?${qs.toString()}`;
}

/**
 * Fetches a quote from the server proxy.
 * Throws an Error with a user-friendly message on failure.
 */
export async function fetchSwapQuote(params: SwapQuoteParams): Promise<SwapQuote> {
  const res = await fetch(buildQuoteUrl(params), {
    headers: { 'Content-Type': 'application/json' },
  });
  const data = (await res.json().catch(() => null)) as
    | (SwapQuote & { error?: string })
    | null;

  if (!res.ok) {
    const reason = data && typeof data.error === 'string' ? data.error : `${res.status} ${res.statusText}`;
    if (res.status === 429) throw new Error('Too many requests. Please wait a moment.');
    if (reason.includes('No route') || reason.includes('no route')) {
      throw new Error('No swap route found. Try increasing the amount or slippage.');
    }
    if (res.status === 400) throw new Error('Invalid token or amount.');
    throw new Error('Could not fetch a quote. Try again.');
  }
  if (!data || !data.outAmount) {
    throw new Error('Could not fetch a quote. Try again.');
  }
  return data;
}

/** Price impact percentage as a float (0 when unknown). */
export function priceImpactPct(quote: SwapQuote | null | undefined): number {
  if (!quote) return 0;
  const n = parseFloat(quote.priceImpactPct);
  return Number.isFinite(n) ? n : 0;
}

/** Route labels joined with " → ". */
export function routeLabels(quote: SwapQuote | null | undefined): string {
  if (!quote?.routePlan?.length) return '—';
  return quote.routePlan
    .map((r) => r.swapInfo?.label ?? '')
    .filter(Boolean)
    .join(' → ');
}
