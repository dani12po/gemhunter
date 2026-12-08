/**
 * Wallet LP pool scan — moved verbatim from the former liquidity page
 * monolith (T4). Uses the Raydium SDK via dynamic import (SSR-safe).
 */

import { PublicKey, Connection } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { formatAmount, shortAddr } from './utils/math';
import type { DetectedLpPool, TokenMeta, NetworkMode } from './types';
import { SOL_MINT } from './types';

export async function fetchTokenMeta(
  mint: string,
  conn: Connection,
): Promise<TokenMeta | null> {
  if (mint === SOL_MINT) {
    return { mint: SOL_MINT, symbol: 'SOL', name: 'Solana', decimals: 9, supply: 0n };
  }
  const { getMint } = await import('@solana/spl-token');
  try {
    const info = await getMint(conn, new PublicKey(mint));
    return {
      mint,
      symbol: shortAddr(mint),
      name: `Token (${shortAddr(mint)})`,
      decimals: info.decimals,
      supply: info.supply,
    };
  } catch {
    return null;
  }
}

export async function scanWalletLpPools(
  connection: Connection,
  owner: PublicKey,
  network: NetworkMode,
): Promise<DetectedLpPool[]> {
  try {
    const { CpmmPoolInfoLayout, DEVNET_PROGRAM_ID, CREATE_CPMM_POOL_PROGRAM } = await import(
      '@raydium-io/raydium-sdk-v2'
    );

    const CPMM_PROGRAM_MAINNET = CREATE_CPMM_POOL_PROGRAM.toBase58();
    const CPMM_PROGRAM_DEVNET = DEVNET_PROGRAM_ID.CREATE_CPMM_POOL_PROGRAM.toBase58();
    const CPMM_PROGRAM_ID = network === 'devnet' ? CPMM_PROGRAM_DEVNET : CPMM_PROGRAM_MAINNET;

    const getLpMint = (state: any): string => (state.mintLp ?? state.lpMint)?.toBase58?.() ?? '';

    // Step 1: all token accounts with balance > 0
    const allTokenAccounts = await connection.getParsedTokenAccountsByOwner(owner, {
      programId: TOKEN_PROGRAM_ID,
    });
    const candidates = allTokenAccounts.value.filter(({ account }) => {
      const amount = account.data.parsed?.info?.tokenAmount?.amount;
      return amount && BigInt(amount) > 0n;
    });
    if (candidates.length === 0) return [];

    // Step 2: batch fetch mint accounts to check mintAuthority
    const mintPubkeys = candidates.map(
      ({ account }) => new PublicKey(account.data.parsed.info.mint),
    );
    const mintAccountInfos = await connection.getMultipleAccountsInfo(mintPubkeys);

    const validEntries: Array<{
      lpMint: string;
      rawAmount: bigint;
      poolId: PublicKey;
      poolData: Buffer;
    }> = [];

    // Step 3: a token is an LP token only when its mint authority is owned by
    // the Raydium CPMM program (pool account = mint authority).
    const authorityPubkeys: (PublicKey | null)[] = mintAccountInfos.map((info) => {
      if (!info || info.data.length < 82) return null;
      if (info.data[4] !== 1) return null;
      try {
        return new PublicKey(info.data.slice(5, 37));
      } catch {
        return null;
      }
    });

    const authorityKeys = authorityPubkeys.map((p) => p ?? PublicKey.default);
    const authorityAccountInfos = await connection.getMultipleAccountsInfo(authorityKeys);

    for (let i = 0; i < candidates.length; i++) {
      const authPubkey = authorityPubkeys[i];
      const authAccount = authorityAccountInfos[i];
      if (!authPubkey || !authAccount) continue;

      const lpMintStr = candidates[i].account.data.parsed.info.mint as string;
      const rawAmount = BigInt(candidates[i].account.data.parsed.info.tokenAmount.amount);
      const ownerStr = authAccount.owner.toBase58();
      const isCpmm = ownerStr === CPMM_PROGRAM_MAINNET || ownerStr === CPMM_PROGRAM_DEVNET;

      if (!isCpmm || authAccount.data.length < 300) continue;

      try {
        const poolState = CpmmPoolInfoLayout.decode(authAccount.data) as any;
        if (getLpMint(poolState) === lpMintStr) {
          validEntries.push({
            lpMint: lpMintStr,
            rawAmount,
            poolId: authPubkey,
            poolData: Buffer.from(authAccount.data),
          });
        }
      } catch {
        /* not a valid CPMM pool */
      }
    }

    // Step 4: fallback — program accounts with memcmp on mintLp (offset 136)
    const foundMints = new Set(validEntries.map((e) => e.lpMint));
    const missing = candidates.filter(
      (c) => !foundMints.has(c.account.data.parsed.info.mint as string),
    );

    if (missing.length > 0) {
      for (const candidate of missing) {
        const lpMintStr = candidate.account.data.parsed.info.mint as string;
        const rawAmount = BigInt(candidate.account.data.parsed.info.tokenAmount.amount);
        try {
          const pools = await connection
            .getProgramAccounts(new PublicKey(CPMM_PROGRAM_ID), {
              filters: [{ memcmp: { offset: 136, bytes: lpMintStr } }],
            })
            .catch(() => []);

          if (pools.length > 0) {
            const p = pools[0];
            try {
              const poolState = CpmmPoolInfoLayout.decode(p.account.data) as any;
              if (getLpMint(poolState) === lpMintStr) {
                validEntries.push({
                  lpMint: lpMintStr,
                  rawAmount,
                  poolId: p.pubkey,
                  poolData: Buffer.from(p.account.data),
                });
              }
            } catch {
              /* skip */
            }
          }
        } catch {
          /* skip */
        }
      }
    }

    if (validEntries.length === 0) return [];

    // Step 5: decode pool data and fetch reserves
    const results = await Promise.all(
      validEntries.map(async (entry): Promise<DetectedLpPool | null> => {
        try {
          const poolState = CpmmPoolInfoLayout.decode(entry.poolData) as any;
          const mintAStr: string = poolState.mintA?.toBase58?.() ?? '';
          const mintBStr: string = poolState.mintB?.toBase58?.() ?? '';
          if (!mintAStr || !mintBStr) return null;

          const [vaultA, vaultB, metaA, metaB] = await Promise.all([
            connection.getTokenAccountBalance(poolState.vaultA).catch(() => null),
            connection.getTokenAccountBalance(poolState.vaultB).catch(() => null),
            fetchTokenMeta(mintAStr, connection),
            fetchTokenMeta(mintBStr, connection),
          ]);

          if (!vaultA || !vaultB) return null;

          const reserveA = BigInt(vaultA.value.amount);
          const reserveB = BigInt(vaultB.value.amount);
          const lpSupply = BigInt(poolState.lpAmount?.toString() ?? '0');
          const lpDecimals = Number(poolState.lpDecimals ?? 9);
          const sharePercent =
            lpSupply > 0n ? ((Number(entry.rawAmount) / Number(lpSupply)) * 100).toFixed(4) : '0';

          return {
            poolId: entry.poolId.toBase58(),
            lpMint: entry.lpMint,
            lpDecimals,
            lpBalanceRaw: entry.rawAmount,
            lpBalance: formatAmount(entry.rawAmount, lpDecimals),
            mintA: mintAStr,
            mintB: mintBStr,
            symbolA: metaA?.symbol ?? shortAddr(mintAStr),
            symbolB: metaB?.symbol ?? shortAddr(mintBStr),
            decimalsA: metaA?.decimals ?? 9,
            decimalsB: metaB?.decimals ?? 9,
            reserveA,
            reserveB,
            lpSupply,
            tradeFeeRate: 2500,
            sharePercent,
            poolName: `${metaA?.symbol ?? shortAddr(mintAStr)} / ${metaB?.symbol ?? shortAddr(mintBStr)}`,
          };
        } catch {
          return null;
        }
      }),
    );

    return results.filter((r): r is DetectedLpPool => r !== null);
  } catch (e) {
    console.error('scanWalletLpPools error:', e);
    return [];
  }
}
