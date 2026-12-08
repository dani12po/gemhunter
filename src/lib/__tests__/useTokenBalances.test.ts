/**
 * Tests for the batched token balance fetch (GH-F12).
 *
 * Asserts the wallet makes exactly ONE getParsedTokenAccountsByOwner call
 * per SPL program (Token + Token-2022) and ONE getBalance for SOL —
 * never a per-token RPC loop.
 */

import { describe, it, expect, vi } from 'vitest';
import { PublicKey } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';
import { fetchTokenBalances, rawBalanceFor } from '@/lib/swap/balances';
import { SOL_MINT } from '@/lib/swap/tokens';

function parsedAccount(mint: string, amount: string, decimals: number) {
  return {
    account: {
      data: {
        parsed: {
          info: { mint, tokenAmount: { amount, decimals, uiAmount: null } },
        },
      },
    },
  };
}

const OWNER = new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');

function makeConnection() {
  return {
    getBalance: vi.fn().mockResolvedValue(1_500_000_000),
    getParsedTokenAccountsByOwner: vi.fn().mockImplementation(
      (_owner: PublicKey, cfg: { programId: PublicKey }) => {
        if (cfg.programId.equals(TOKEN_PROGRAM_ID)) {
          return {
            value: [
              parsedAccount('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', '12345000', 5),
              parsedAccount('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', '2500000', 6),
            ],
          };
        }
        // Token-2022 program
        return {
          value: [parsedAccount('JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', '987000', 6)],
        };
      },
    ),
  };
}

describe('fetchTokenBalances — RPC call counts', () => {
  it('calls getParsedTokenAccountsByOwner exactly ONCE per SPL program', async () => {
    const conn = makeConnection();
    await fetchTokenBalances(conn, OWNER);

    expect(conn.getParsedTokenAccountsByOwner).toHaveBeenCalledTimes(2);
    const calls = conn.getParsedTokenAccountsByOwner.mock.calls;
    const programIds = calls.map((c) => (c[1] as { programId: PublicKey }).programId.toBase58());
    expect(programIds).toContain(TOKEN_PROGRAM_ID.toBase58());
    expect(programIds).toContain(TOKEN_2022_PROGRAM_ID.toBase58());
    expect(new Set(programIds).size).toBe(2);
  });

  it('calls getBalance exactly ONCE (native SOL)', async () => {
    const conn = makeConnection();
    await fetchTokenBalances(conn, OWNER);
    expect(conn.getBalance).toHaveBeenCalledTimes(1);
    expect(conn.getBalance).toHaveBeenCalledWith(OWNER);
  });

  it('does NOT issue a per-token RPC loop for many tokens', async () => {
    const conn = makeConnection();
    // 3 token accounts across 2 programs — still only 2 parsed calls
    await fetchTokenBalances(conn, OWNER);
    expect(conn.getParsedTokenAccountsByOwner.mock.calls.length).toBeLessThanOrEqual(2);
  });
});

describe('fetchTokenBalances — result mapping', () => {
  it('maps SPL balances by mint with raw bigint amounts', async () => {
    const conn = makeConnection();
    const res = await fetchTokenBalances(conn, OWNER);

    expect(res.tokens['DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263']).toEqual({
      mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
      amount: 12345000n,
      decimals: 5,
    });
    expect(res.tokens['JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'].amount).toBe(987000n);
    expect(res.solLamports).toBe(1_500_000_000n);
  });

  it('skips zero-balance accounts', async () => {
    const conn = makeConnection();
    conn.getParsedTokenAccountsByOwner.mockImplementation(
      (_o: PublicKey, cfg: { programId: PublicKey }) =>
        cfg.programId.equals(TOKEN_PROGRAM_ID)
          ? { value: [parsedAccount('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', '0', 5)] }
          : { value: [] },
    );
    const res = await fetchTokenBalances(conn, OWNER);
    expect(res.tokens).toEqual({});
  });

  it('keeps the larger balance when a mint appears in both programs', async () => {
    const conn = makeConnection();
    conn.getParsedTokenAccountsByOwner.mockImplementation(
      (_o: PublicKey, cfg: { programId: PublicKey }) =>
        cfg.programId.equals(TOKEN_PROGRAM_ID)
          ? { value: [parsedAccount('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', '100', 5)] }
          : { value: [parsedAccount('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', '999', 5)] },
    );
    const res = await fetchTokenBalances(conn, OWNER);
    expect(res.tokens['DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'].amount).toBe(999n);
  });
});

describe('rawBalanceFor', () => {
  it('returns native SOL for the wSOL mint', async () => {
    const conn = makeConnection();
    const res = await fetchTokenBalances(conn, OWNER);
    expect(rawBalanceFor(res, SOL_MINT)).toBe(1_500_000_000n);
  });

  it('returns null for unknown mints and null input', () => {
    expect(rawBalanceFor(null, SOL_MINT)).toBeNull();
    expect(rawBalanceFor({ tokens: {}, solLamports: 0n }, 'unknownmint')).toBeNull();
  });
});
