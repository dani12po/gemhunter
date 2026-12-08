/**
 * LP position scan for the Burn LP page (T5).
 * Only Raydium CPMM LP mints (mint-authority guard) are listed, with real
 * decimals from the mint account.
 */

import { PublicKey, Connection } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getMint, type Mint } from '@solana/spl-token';
import { formatRawAmount } from '@/lib/token/parseAmount';
import { RAYDIUM_CPMM_MAINNET, RAYDIUM_CPMM_DEVNET } from './guard';
import type { LiquidityPosition } from './types';

/**
 * Returns true only when the token's mintAuthority is one of the known
 * Raydium CPMM program addresses. Never returns true for arbitrary tokens.
 */
export async function isLPToken(mintInfo: Mint): Promise<boolean> {
  const authority = mintInfo.mintAuthority?.toString();
  if (!authority) return false;
  return authority === RAYDIUM_CPMM_MAINNET || authority === RAYDIUM_CPMM_DEVNET;
}

export async function scanLpPositions(
  connection: Connection,
  owner: PublicKey,
): Promise<LiquidityPosition[]> {
  const tokenAccounts = await connection.getParsedTokenAccountsByOwner(owner, {
    programId: TOKEN_PROGRAM_ID,
  });

  const lpPositions: LiquidityPosition[] = [];

  for (const account of tokenAccounts.value) {
    const parsedInfo = account.account.data.parsed.info;
    const tokenMint = new PublicKey(parsedInfo.mint);
    const rawAmount = BigInt(parsedInfo.tokenAmount.amount);
    const uiAmount: number | null = parsedInfo.tokenAmount.uiAmount;

    if (!uiAmount || uiAmount <= 0) continue;

    try {
      const mintInfo = await getMint(connection, tokenMint);
      if (await isLPToken(mintInfo)) {
        lpPositions.push({
          poolAddress: tokenMint.toString(),
          dex: 'Raydium',
          lpTokenMint: tokenMint.toString(),
          lpBalance: formatRawAmount(rawAmount, mintInfo.decimals),
          lpBalanceRaw: rawAmount,
          lpDecimals: mintInfo.decimals,
          valueUSD: uiAmount * 0.1,
        });
      }
    } catch (err) {
      console.error('Error checking token:', tokenMint.toString(), err);
    }
  }

  return lpPositions;
}
