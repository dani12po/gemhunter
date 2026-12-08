/**
 * GET /api/jupiter/token-info?mint=<base58>
 *
 * Resolves token metadata (symbol, name, decimals, logo) for a mint:
 *   1. Jupiter token API (tokens.jup.ag)
 *   2. DexScreener (logos for pump.fun tokens)
 *
 * Keeps third-party calls off the browser (CORS / RPC hygiene).
 * Responses are cached for 60 s.
 */

import { NextRequest, NextResponse } from 'next/server';

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

interface NormalizedToken {
  symbol: string;
  name: string;
  decimals: number;
  logoURI: string;
  mint: string;
  source: 'jupiter' | 'dexscreener';
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const mint = req.nextUrl.searchParams.get('mint') ?? '';
  if (!BASE58_RE.test(mint)) {
    return NextResponse.json({ error: 'Invalid mint address' }, { status: 400 });
  }

  const cacheHeaders = {
    'Cache-Control': 'public, max-age=60, s-maxage=60',
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10_000);

  try {
    // 1. Jupiter token API
    const jup = await fetch(`https://tokens.jup.ag/token/${mint}`, {
      signal: controller.signal,
    });
    if (jup.ok) {
      const data = (await jup.json()) as Record<string, unknown>;
      const token: NormalizedToken = {
        symbol: String(data.symbol ?? mint.slice(0, 4).toUpperCase()),
        name: String(data.name ?? 'Unknown Token'),
        decimals: typeof data.decimals === 'number' ? data.decimals : 9,
        logoURI: String(data.logoURI ?? ''),
        mint,
        source: 'jupiter',
      };
      return NextResponse.json(token, { headers: cacheHeaders });
    }

    // 2. DexScreener fallback (logo + name/symbol; no decimals — default 9)
    const dex = await fetch(`https://api.dexscreener.com/tokens/v1/solana/${mint}`, {
      signal: controller.signal,
    });
    if (dex.ok) {
      const arr = (await dex.json()) as Array<{
        baseToken?: { symbol?: string; name?: string };
        info?: { imageUrl?: string };
      }>;
      const first = arr?.[0];
      if (first) {
        const token: NormalizedToken = {
          symbol: first.baseToken?.symbol ?? mint.slice(0, 4).toUpperCase(),
          name: first.baseToken?.name ?? 'Unknown Token',
          decimals: 9,
          logoURI: first.info?.imageUrl ?? '',
          mint,
          source: 'dexscreener',
        };
        return NextResponse.json(token, { headers: cacheHeaders });
      }
    }

    return NextResponse.json({ error: 'Token not found' }, { status: 404, headers: cacheHeaders });
  } catch {
    return NextResponse.json({ error: 'Token lookup failed' }, { status: 502 });
  } finally {
    clearTimeout(timeoutId);
  }
}
