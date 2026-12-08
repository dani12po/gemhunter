/**
 * Token balance fetching (GH-F12 fix).
 *
 * ONE getParsedTokenAccountsByOwner call per SPL program
 * (Token Program + Token-2022) plus ONE getBalance for native SOL —
 * never a per-token RPC loop.
 *
 * Pure function over a Connection-like object so the call counts can be
 * asserted with a mock in unit tests.
 */

import { PublicKey, type Connection } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
import { POPULAR_TOKENS, SOL_MINT, type SwapToken } from './tokens';
import type { TokenData } from '../types';

export interface RawTokenBalance {
  mint: string;
  /** Raw token amount (smallest unit) */
  amount: bigint;
  decimals: number;
}

export interface TokenBalancesResult {
  /** SPL token balances keyed by mint (Token + Token-2022) */
  tokens: Record<string, RawTokenBalance>;
  /** Native SOL balance in lamports */
  solLamports: bigint;
}

interface ParsedAccountInfo {
  account: {
    data: {
      parsed: {
        info: {
          mint: string;
          tokenAmount: { amount: string; decimals: number; uiAmount: number | null };
        };
      };
    };
  };
}

/**
 * Fetches every token balance the wallet holds with exactly 3 RPC calls:
 *   1. getBalance (SOL)
 *   2. getParsedTokenAccountsByOwner (TOKEN_PROGRAM_ID)
 *   3. getParsedTokenAccountsByOwner (TOKEN_2022_PROGRAM_ID)
 */
export async function fetchTokenBalances(
  connection: Pick<Connection, 'getBalance' | 'getParsedTokenAccountsByOwner'>,
  owner: PublicKey,
): Promise<TokenBalancesResult> {
  const [solLamports, legacyRes, token2022Res] = await Promise.all([
    connection.getBalance(owner),
    connection.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_PROGRAM_ID }),
    connection.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_2022_PROGRAM_ID }),
  ]);

  const tokens: Record<string, RawTokenBalance> = {};

  const collect = (res: { value: ParsedAccountInfo[] }) => {
    for (const acc of res.value) {
      const info = acc.account.data.parsed?.info;
      if (!info?.mint) continue;
      const { amount, decimals } = info.tokenAmount;
      const raw = BigInt(amount);
      if (raw === 0n) continue;
      // Keep the larger balance when the same mint appears twice
      const existing = tokens[info.mint];
      if (!existing || existing.amount < raw) {
        tokens[info.mint] = { mint: info.mint, amount: raw, decimals };
      }
    }
  };

  collect(legacyRes);
  collect(token2022Res);

  return { tokens, solLamports: BigInt(solLamports) };
}

/**
 * Resolves the spendable balance (raw bigint) for a mint.
 * SOL uses the native balance; other mints use their token account.
 */
export function rawBalanceFor(
  result: TokenBalancesResult | null,
  mint: string,
): bigint | null {
  if (!result) return null;
  if (mint === SOL_MINT) return result.solLamports;
  return result.tokens[mint]?.amount ?? null;
}

/** Builds the initial SwapToken for a scanner TokenData (decimals resolved later). */
export function swapTokenFromTokenData(td: TokenData): SwapToken {
  return {
    symbol: td.simbol || '???',
    mint: td.address,
    decimals: 9,
    name: td.nama || td.simbol || 'Unknown',
    logoURI: td.imageUrl || '',
  };
}

/** Tokens the wallet currently holds, popular metadata first, SOL first. */
export function heldTokensFromBalances(result: TokenBalancesResult | null): SwapToken[] {
  if (!result) return [];
  const held = Object.values(result.tokens)
    .filter((b) => b.amount > 0n)
    .map((b) => {
      const popular = POPULAR_TOKENS.find((p) => p.mint === b.mint);
      return (
        popular ?? {
          symbol: b.mint.slice(0, 4).toUpperCase(),
          mint: b.mint,
          decimals: b.decimals,
          name: 'Unknown',
        }
      );
    });
  const sol = POPULAR_TOKENS.find((t) => t.mint === SOL_MINT)!;
  return [sol, ...held.filter((h) => h.mint !== SOL_MINT)];
}
