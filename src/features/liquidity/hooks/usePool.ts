'use client';

/**
 * Token A/B metadata, balances and pool lookup for the liquidity page (T4).
 * Debounced lookups preserved from the monolith (400ms mint, 500ms pool,
 * 700ms balance).
 */

import { useEffect, useRef, useState } from 'react';
import { Connection, PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';
import {
  getAssociatedTokenAddress,
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
} from '@solana/spl-token';
import { DEX_ADAPTERS } from '@/lib/dex';
import { isValidSolanaAddress } from '../utils/math';
import { fetchTokenMeta } from '../scanWalletLpPools';
import { SOL_MINT, type NetworkMode, type PoolInfo, type TokenMeta } from '../types';

async function getTokenBalance(
  conn: Connection,
  wallet: PublicKey,
  mint: string,
): Promise<{ formatted: string; raw: bigint }> {
  try {
    if (mint === SOL_MINT) {
      const bal = await conn.getBalance(wallet);
      return { formatted: (bal / LAMPORTS_PER_SOL).toFixed(4), raw: BigInt(bal) };
    }
    const ata = await getAssociatedTokenAddress(
      new PublicKey(mint),
      wallet,
      false,
      TOKEN_PROGRAM_ID,
      ASSOCIATED_TOKEN_PROGRAM_ID,
    );
    const info = await conn.getTokenAccountBalance(ata);
    return { formatted: info.value.uiAmountString ?? '0', raw: BigInt(info.value.amount) };
  } catch {
    return { formatted: '0', raw: 0n };
  }
}

export interface UsePoolParams {
  activeConn: Connection;
  network: NetworkMode;
  publicKey: PublicKey | null;
  txStatus: string;
}

export function usePool({ activeConn, network, publicKey, txStatus }: UsePoolParams) {
  const [mintAInput, setMintAInput] = useState(SOL_MINT);
  const [mintBInput, setMintBInput] = useState('');
  const [tokenA, setTokenA] = useState<TokenMeta | null>({
    mint: SOL_MINT,
    symbol: 'SOL',
    name: 'Solana',
    decimals: 9,
    supply: 0n,
  });
  const [tokenB, setTokenB] = useState<TokenMeta | null>(null);
  const [balanceA, setBalanceA] = useState('—');
  const [balanceB, setBalanceB] = useState('—');
  const [errorA, setErrorA] = useState('');
  const [errorB, setErrorB] = useState('');
  const [pool, setPool] = useState<PoolInfo | null>(null);
  const [poolChecking, setPoolChecking] = useState(false);
  const [solPrice, setSolPrice] = useState(150);

  const timerA = useRef<ReturnType<typeof setTimeout>>();
  const timerB = useRef<ReturnType<typeof setTimeout>>();
  const timerPool = useRef<ReturnType<typeof setTimeout>>();
  const timerBal = useRef<ReturnType<typeof setTimeout>>();

  // Lookup Token A
  useEffect(() => {
    clearTimeout(timerA.current);
    const raw = mintAInput.trim();
    if (!raw) {
      setTokenA(null);
      setErrorA('');
      return;
    }
    if (!isValidSolanaAddress(raw)) {
      setTokenA(null);
      setErrorA('Invalid address format');
      return;
    }
    setErrorA('');
    timerA.current = setTimeout(() => {
      fetchTokenMeta(raw, activeConn).then((meta) => {
        if (meta) {
          setTokenA(meta);
          setErrorA('');
        } else {
          setTokenA(null);
          setErrorA('Token not found');
        }
      });
    }, 400);
  }, [mintAInput, activeConn]);

  // Lookup Token B
  useEffect(() => {
    clearTimeout(timerB.current);
    const raw = mintBInput.trim();
    if (!raw) {
      setTokenB(null);
      setErrorB('');
      setPool(null);
      return;
    }
    if (!isValidSolanaAddress(raw)) {
      setTokenB(null);
      setErrorB('Invalid address format');
      return;
    }
    setErrorB('');
    timerB.current = setTimeout(() => {
      fetchTokenMeta(raw, activeConn).then((meta) => {
        if (meta) {
          setTokenB(meta);
          setErrorB('');
        } else {
          setTokenB(null);
          setErrorB('Token not found — check the mint address');
        }
      });
    }, 400);
  }, [mintBInput, activeConn]);

  // Check pool existence
  useEffect(() => {
    clearTimeout(timerPool.current);
    if (!tokenA || !tokenB) {
      setPool(null);
      return;
    }

    setPoolChecking(true);
    timerPool.current = setTimeout(() => {
      const adapter = DEX_ADAPTERS.raydium;
      if (adapter && adapter.findPool) {
        adapter
          .findPool(activeConn, tokenA.mint, tokenB.mint, network)
          .then((info) => {
            setPoolChecking(false);
            setPool(info as PoolInfo | null);
          })
          .catch(() => {
            setPoolChecking(false);
            setPool(null);
          });
      } else {
        setPoolChecking(false);
        setPool(null);
      }
    }, 500);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by mint strings; full token objects would retrigger on meta refresh
  }, [tokenA?.mint, tokenB?.mint, network, activeConn]);

  // SOL price (Jupiter)
  useEffect(() => {
    fetch('https://api.jup.ag/price/v2?ids=So11111111111111111111111111111111111111112')
      .then((res) => res.json())
      .then((data) => {
        const price = data?.data?.So11111111111111111111111111111111111111112?.price;
        if (price) setSolPrice(parseFloat(price));
      })
      .catch(() => {});
  }, []);

  // Balances
  useEffect(() => {
    clearTimeout(timerBal.current);
    if (!publicKey) {
      setBalanceA('—');
      setBalanceB('—');
      return;
    }

    timerBal.current = setTimeout(() => {
      if (tokenA) {
        getTokenBalance(activeConn, publicKey, tokenA.mint).then((r) => setBalanceA(r.formatted));
      }
      if (tokenB) {
        getTokenBalance(activeConn, publicKey, tokenB.mint).then((r) => setBalanceB(r.formatted));
      }
    }, 700);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- balance refresh keyed by mints and tx completion
  }, [publicKey, tokenA?.mint, tokenB?.mint, txStatus, activeConn]);

  return {
    mintAInput,
    setMintAInput,
    mintBInput,
    setMintBInput,
    tokenA,
    setTokenA,
    tokenB,
    setTokenB,
    balanceA,
    balanceB,
    errorA,
    errorB,
    pool,
    setPool,
    poolChecking,
    solPrice,
  };
}
