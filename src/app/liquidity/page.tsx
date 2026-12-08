'use client';
/**
 * LIQUIDITY PAGE — Raydium CPMM Support
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from '../../components/layout/Header';
import { SwapModal } from '../../components/swap/SwapModal';
import { Button } from '../../components/ui';
import { useWallet } from '@solana/wallet-adapter-react';
import { PublicKey, Connection, LAMPORTS_PER_SOL } from '@solana/web3.js';
import {
  getAssociatedTokenAddress,
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getMint,
} from '@solana/spl-token';
import type { DexProvider } from '../../lib/dex';
import {
  DEX_ADAPTERS,
  executeCreatePool,
  executeAddLiquidity,
  executeRemoveLiquidity,
} from '../../lib/dex';
import Decimal from 'decimal.js';
import { useWalletNetwork } from '../../hooks/useWalletNetwork';
import { explorerTxUrl } from '../../lib/explorer';
import { DEFAULT_NETWORK, IS_MAINNET, getRpcEndpoint } from '../../lib/network/defaults';

// Set high precision for financial calculations
Decimal.set({ precision: 30 });

// ─── CONSTANTS ────────────────────────────────────────────────
const SOL_MINT = 'So11111111111111111111111111111111111111112';
const DEVNET_RPC = getRpcEndpoint('devnet');
const MAINNET_RPC = getRpcEndpoint('mainnet-beta');

type NetworkMode = 'devnet' | 'mainnet';
type TxStatus = 'idle' | 'building' | 'signing' | 'confirming' | 'success' | 'error';
type PageTab = 'add' | 'remove';

interface TokenMeta {
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  logoURI?: string;
  created_at?: number; // timestamp
  supply?: bigint;
}

interface PoolInfo {
  exists: boolean;
  poolId: string;
  lpMint: string;
  lpDecimals: number;
  feeConfigIndex: number;
  tradeFeeRate: number;
  reserveA: bigint;
  reserveB: bigint;
  lpSupply: bigint;
}

interface UserPoolPosition {
  lpBalance: string;
  lpBalanceRaw: bigint;
  sharePercent: string;
  valueA: string;
  valueB: string;
}

interface DetectedLpPool {
  poolId: string;
  lpMint: string;
  lpDecimals: number;
  lpBalanceRaw: bigint;
  lpBalance: string;
  mintA: string;
  mintB: string;
  symbolA: string;
  symbolB: string;
  decimalsA: number;
  decimalsB: number;
  reserveA: bigint;
  reserveB: bigint;
  lpSupply: bigint;
  tradeFeeRate: number;
  sharePercent: string;
  poolName: string; // e.g. "SOL / PEPE"
}

// ─── HELPERS ──────────────────────────────────────────────────
function isValidSolanaAddress(s: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim());
}

function shortAddr(s: string): string {
  return s.length > 12 ? `${s.slice(0, 6)}...${s.slice(-4)}` : s;
}

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).catch(() => {});
}

function formatAmount(raw: bigint, decimals: number, dp = 4): string {
  if (raw === 0n) return '0';
  const divisor = BigInt(10 ** decimals);
  const whole = raw / divisor;
  const frac = raw % divisor;
  const fracStr = frac.toString().padStart(decimals, '0').slice(0, dp);
  return `${whole}.${fracStr}`;
}

function toRaw(amount: string, decimals: number): bigint {
  if (!amount || isNaN(parseFloat(amount))) return 0n;
  try {
    const d = new Decimal(amount).mul(new Decimal(10).pow(decimals));
    return BigInt(d.toFixed(0));
  } catch {
    return 0n;
  }
}

async function fetchTokenMeta(mint: string, conn: Connection): Promise<TokenMeta | null> {
  if (mint === SOL_MINT) {
    return { mint: SOL_MINT, symbol: 'SOL', name: 'Solana', decimals: 9, supply: 0n };
  }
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

async function getTokenBalance(
  conn: Connection,
  wallet: PublicKey,
  mint: string,
  _decimals: number,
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

function calcLpReceived(pool: PoolInfo, rawA: bigint, rawB: bigint): bigint {
  const MINIMUM_LIQUIDITY = 1000n;
  if (pool.lpSupply === 0n || pool.reserveA === 0n || pool.reserveB === 0n) {
    const product = rawA * rawB;
    const sqrt = BigInt(Math.floor(Math.sqrt(Number(product))));
    return sqrt > MINIMUM_LIQUIDITY ? sqrt - MINIMUM_LIQUIDITY : 0n;
  }
  const lpFromA = (rawA * pool.lpSupply) / pool.reserveA;
  const lpFromB = (rawB * pool.lpSupply) / pool.reserveB;
  return lpFromA < lpFromB ? lpFromA : lpFromB;
}

function calcRemoveOutput(pool: PoolInfo, lpBurned: bigint): { outA: bigint; outB: bigint } {
  if (pool.lpSupply === 0n) return { outA: 0n, outB: 0n };
  return {
    outA: (lpBurned * pool.reserveA) / pool.lpSupply,
    outB: (lpBurned * pool.reserveB) / pool.lpSupply,
  };
}

async function scanWalletLpPools(
  connection: Connection,
  owner: PublicKey,
  network: NetworkMode,
): Promise<DetectedLpPool[]> {
  try {
    const { CpmmPoolInfoLayout, DEVNET_PROGRAM_ID, CREATE_CPMM_POOL_PROGRAM } =
      await import('@raydium-io/raydium-sdk-v2');

    const CPMM_PROGRAM_MAINNET = CREATE_CPMM_POOL_PROGRAM.toBase58();
    const CPMM_PROGRAM_DEVNET = DEVNET_PROGRAM_ID.CREATE_CPMM_POOL_PROGRAM.toBase58();
    const CPMM_PROGRAM_ID = network === 'devnet' ? CPMM_PROGRAM_DEVNET : CPMM_PROGRAM_MAINNET;

    // Helper: decode field name yang benar dari SDK (mintLp, bukan lpMint)
    const getLpMint = (state: any): string => (state.mintLp ?? state.lpMint)?.toBase58?.() ?? '';

    // Step 1: Ambil semua token accounts wallet dengan balance > 0
    const allTokenAccounts = await connection.getParsedTokenAccountsByOwner(owner, {
      programId: TOKEN_PROGRAM_ID,
    });
    const candidates = allTokenAccounts.value.filter(({ account }) => {
      const amount = account.data.parsed?.info?.tokenAmount?.amount;
      return amount && BigInt(amount) > 0n;
    });
    if (candidates.length === 0) return [];

    // Step 2: Batch fetch mint accounts untuk cek mintAuthority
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

    // Step 3: Untuk setiap token, cek apakah mintAuthority-nya adalah pool CPMM
    // Layout SPL Mint: [36 bytes header] [4: hasAuthority flag] [5-36: authority pubkey]
    // Raydium CPMM: mintAuthority LP token = pool account address itu sendiri
    const authorityPubkeys: (PublicKey | null)[] = mintAccountInfos.map((info) => {
      if (!info || info.data.length < 82) return null;
      if (info.data[4] !== 1) return null; // no authority
      try {
        return new PublicKey(info.data.slice(5, 37));
      } catch {
        return null;
      }
    });

    // Batch fetch semua authority accounts sekaligus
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

    // Step 4: Fallback — query program accounts dengan memcmp filter pada offset mintLp = 136
    // Hanya untuk token yang belum ditemukan di step 3
    const foundMints = new Set(validEntries.map((e) => e.lpMint));
    const missing = candidates.filter(
      (c) => !foundMints.has(c.account.data.parsed.info.mint as string),
    );

    if (missing.length > 0) {
      for (const candidate of missing) {
        const lpMintStr = candidate.account.data.parsed.info.mint as string;
        const rawAmount = BigInt(candidate.account.data.parsed.info.tokenAmount.amount);
        try {
          // Offset 136 = mintLp field dalam CpmmPoolInfoLayout
          // Layout: discriminator(8) + configId(32) + poolCreator(32) + vaultA(32) + vaultB(32) + mintLp(32)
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

    // Step 5: Decode pool data dan ambil reserve info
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
          // SDK field: lpAmount (bukan lpSupply)
          const lpSupply = BigInt(poolState.lpAmount?.toString() ?? '0');
          // SDK field: lpDecimals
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

// ─── MAIN COMPONENT ───────────────────────────────────────────
export default function LiquidityPage() {
  const { publicKey, sendTransaction, signTransaction, connected } = useWallet();
  const { network: walletNetwork, label: networkLabel } = useWalletNetwork();

  // Sync network state with wallet's actual network
  const [network, setNetwork] = useState<NetworkMode>(IS_MAINNET ? 'mainnet' : 'devnet');

  // Auto-update when wallet network changes
  useEffect(() => {
    if (walletNetwork === 'mainnet-beta') setNetwork('mainnet');
    else if (walletNetwork === 'devnet') setNetwork('devnet');
  }, [walletNetwork]);
  const [activeTab, setActiveTab] = useState<PageTab>('add');
  const [isSwapOpen, setIsSwapOpen] = useState(false);
  const [selectedDex] = useState<DexProvider>('raydium');
  const [, setIsLoading] = useState(false);

  const activeConn = React.useMemo(
    () =>
      network === 'devnet'
        ? new Connection(DEVNET_RPC, 'confirmed')
        : new Connection(MAINNET_RPC, 'confirmed'),
    [network],
  );

  // Token A
  const [mintAInput, setMintAInput] = useState(SOL_MINT);
  const [tokenA, setTokenA] = useState<TokenMeta | null>({
    mint: SOL_MINT,
    symbol: 'SOL',
    name: 'Solana',
    decimals: 9,
    supply: 0n,
  });
  const [, setLoadingA] = useState(false);
  const [, setErrorA] = useState('');
  const [balanceA, setBalanceA] = useState('—');

  // Token B
  const [mintBInput, setMintBInput] = useState('');
  const [tokenB, setTokenB] = useState<TokenMeta | null>(null);
  const [, setLoadingB] = useState(false);
  const [, setErrorB] = useState('');
  const [balanceB, setBalanceB] = useState('—');

  // Amounts
  const [amountA, setAmountA] = useState('');
  const [amountB, setAmountB] = useState('');
  const [targetPriceUsd, setTargetPriceUsd] = useState('');
  const [solPrice, setSolPrice] = useState(150); // Default fallback

  // Fee config
  const [feeConfigIndex] = useState(0);

  // Pool
  const [pool, setPool] = useState<PoolInfo | null>(null);
  const [, setCheckingPool] = useState(false);
  const [, setLpPreview] = useState('');

  // User position
  const [userPosition, setUserPosition] = useState<UserPoolPosition | null>(null);
  const [removePercent, setRemovePercent] = useState(100);
  const [removePreview, setRemovePreview] = useState<{ outA: string; outB: string } | null>(null);

  // TX
  const [txStatus, setTxStatus] = useState<TxStatus>('idle');
  const [txMsg, setTxMsg] = useState('');
  const [txSig, setTxSig] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Remove Liquidity Overhaul States
  const [detectedPools, setDetectedPools] = useState<DetectedLpPool[]>([]);
  const [scanningPools, setScanningPools] = useState(false);
  const [selectedLpPool, setSelectedLpPool] = useState<DetectedLpPool | null>(null);

  const [feeEarned, setFeeEarned] = useState<{ tokenA: string; tokenB: string } | null>(null);
  const [lockMonths, setLockMonths] = useState(0);
  const [lockInfo, setLockInfo] = useState<{
    lockedUntil: number;
    lockTx: string;
    lpAmount: string;
  } | null>(null);

  // Prefill state — set when "Tambah Liquidity" clicked from Remove tab
  const [prefillAddLiquidity, setPrefillAddLiquidity] = useState<{
    tokenBMint: string;
    poolId: string;
    poolName: string;
  } | null>(null);

  // Toast state
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | 'info' } | null>(
    null,
  );
  const toastTimerRef = useRef<ReturnType<typeof setTimeout>>();

  const showToast = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    clearTimeout(toastTimerRef.current);
    setToast({ msg, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  };

  const isTxLoading = ['building', 'signing', 'confirming'].includes(txStatus);

  const timerA = useRef<ReturnType<typeof setTimeout>>();
  const timerB = useRef<ReturnType<typeof setTimeout>>();
  const timerPool = useRef<ReturnType<typeof setTimeout>>();
  const timerPos = useRef<ReturnType<typeof setTimeout>>();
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
      setErrorA('Format address tidak valid');
      return;
    }
    setLoadingA(true);
    setErrorA('');
    timerA.current = setTimeout(() => {
      fetchTokenMeta(raw, activeConn).then((meta) => {
        setLoadingA(false);
        if (meta) {
          setTokenA(meta);
          setErrorA('');
        } else {
          setTokenA(null);
          setErrorA('Token tidak ditemukan');
        }
      });
    }, 400);
  }, [mintAInput, network, activeConn]);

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
      setErrorB('Format address tidak valid');
      return;
    }
    setLoadingB(true);
    setErrorB('');
    timerB.current = setTimeout(() => {
      fetchTokenMeta(raw, activeConn).then((meta) => {
        setLoadingB(false);
        if (meta) {
          setTokenB(meta);
          setErrorB('');
        } else {
          setTokenB(null);
          setErrorB('Token tidak ditemukan — pastikan mint address benar');
        }
      });
    }, 400);
  }, [mintBInput, network, activeConn]);

  // Check pool existence
  useEffect(() => {
    clearTimeout(timerPool.current);
    if (!tokenA || !tokenB) {
      setPool(null);
      return;
    }

    setCheckingPool(true);
    timerPool.current = setTimeout(() => {
      const adapter = DEX_ADAPTERS[selectedDex];
      if (adapter && adapter.findPool) {
        adapter
          .findPool(activeConn, tokenA.mint, tokenB.mint, network)
          .then((info) => {
            setCheckingPool(false);
            setPool(info as any);
          })
          .catch(() => {
            setCheckingPool(false);
            setPool(null);
          });
      } else {
        setCheckingPool(false);
        setPool(null);
      }
    }, 500);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tokenA/tokenB derived from the mint keys; adding full objects would retrigger on every meta refresh
  }, [tokenA?.mint, tokenB?.mint, network, selectedDex, activeConn]);

  // Balances & SOL Price
  useEffect(() => {
    fetch('https://api.jup.ag/price/v2?ids=So11111111111111111111111111111111111111112')
      .then((res) => res.json())
      .then((data) => {
        const price = data?.data?.So11111111111111111111111111111111111111112?.price;
        if (price) setSolPrice(parseFloat(price));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    clearTimeout(timerBal.current);
    if (!publicKey) {
      setBalanceA('—');
      setBalanceB('—');
      return;
    }

    timerBal.current = setTimeout(() => {
      if (tokenA) {
        getTokenBalance(activeConn, publicKey, tokenA.mint, tokenA.decimals).then((r) =>
          setBalanceA(r.formatted),
        );
      }
      if (tokenB) {
        getTokenBalance(activeConn, publicKey, tokenB.mint, tokenB.decimals).then((r) =>
          setBalanceB(r.formatted),
        );
      }
    }, 700);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- balance refresh keyed by mints; full token objects unnecessary
  }, [publicKey, tokenA?.mint, tokenB?.mint, network, txStatus, activeConn]);

  // LP preview
  useEffect(() => {
    if (!pool || !tokenA || !tokenB || !amountA || !amountB) {
      setLpPreview('');
      return;
    }
    try {
      const lp = calcLpReceived(
        pool,
        toRaw(amountA, tokenA.decimals),
        toRaw(amountB, tokenB.decimals),
      );
      setLpPreview(formatAmount(lp, pool.lpDecimals));
    } catch {
      setLpPreview('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tokenA/tokenB decimals read via toRaw; mint keys suffice
  }, [amountA, amountB, pool]);

  // User LP position
  useEffect(() => {
    clearTimeout(timerPos.current);
    if (!publicKey || !pool || activeTab === 'remove') {
      return;
    }

    timerPos.current = setTimeout(() => {
      const adapter = DEX_ADAPTERS[selectedDex];
      if (!adapter || !adapter.fetchPosition) {
        setUserPosition(null);
        return;
      }

      adapter
        .fetchPosition(activeConn, publicKey, pool as any)
        .then((pos) => {
          if (!pos) {
            setUserPosition(null);
            return;
          }

          // Format values if they are raw strings from adapter
          const formattedPos = { ...pos };
          if (tokenA && tokenB && pool.lpDecimals) {
            formattedPos.lpBalance = formatAmount(pos.lpBalanceRaw, pool.lpDecimals);
            formattedPos.valueA = formatAmount(BigInt(pos.valueA), tokenA.decimals);
            formattedPos.valueB = formatAmount(BigInt(pos.valueB), tokenB.decimals);
          }

          setUserPosition(formattedPos);

          // Calculate Fee Earned
          if (formattedPos && pool && tokenA && tokenB) {
            const feeRateDecimal = pool.tradeFeeRate / 1_000_000;
            const shareDecimal = parseFloat(formattedPos.sharePercent) / 100;
            const earnedA = Number(pool.reserveA) * feeRateDecimal * shareDecimal;
            const earnedB = Number(pool.reserveB) * feeRateDecimal * shareDecimal;

            setFeeEarned({
              tokenA: (earnedA / Math.pow(10, tokenA.decimals)).toFixed(6),
              tokenB: (earnedB / Math.pow(10, tokenB.decimals)).toFixed(6),
            });
          } else {
            setFeeEarned(null);
          }
        })
        .catch(() => {
          setUserPosition(null);
          setFeeEarned(null);
        });
    }, 600);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rescan only on pool/network change, not every tab flip
  }, [publicKey, pool, network, txStatus, selectedDex, activeConn, tokenA, tokenB]);

  // Auto-scan LP pools when switching to Remove tab
  useEffect(() => {
    if (activeTab === 'remove' && publicKey && connected) {
      setScanningPools(true);
      setSelectedLpPool(null);
      scanWalletLpPools(activeConn, publicKey, network)
        .then((pools) => {
          setDetectedPools(pools);
          if (pools.length > 0) setSelectedLpPool(pools[0]);
        })
        .finally(() => setScanningPools(false));
    }
  }, [activeTab, publicKey, connected, network, activeConn]);

  // Consume prefill when Add tab becomes active
  useEffect(() => {
    if (activeTab === 'add' && prefillAddLiquidity) {
      setMintAInput(SOL_MINT);
      setMintBInput(prefillAddLiquidity.tokenBMint);
      setPrefillAddLiquidity(null);
    }
  }, [activeTab, prefillAddLiquidity]);

  // Sync selectedLpPool to existing states for compatibility
  useEffect(() => {
    if (selectedLpPool && activeTab === 'remove') {
      const p: PoolInfo = {
        exists: true,
        poolId: selectedLpPool.poolId,
        lpMint: selectedLpPool.lpMint,
        lpDecimals: selectedLpPool.lpDecimals,
        feeConfigIndex: 0,
        tradeFeeRate: selectedLpPool.tradeFeeRate,
        reserveA: selectedLpPool.reserveA,
        reserveB: selectedLpPool.reserveB,
        lpSupply: selectedLpPool.lpSupply,
      };
      setPool(p);
      setTokenA({
        mint: selectedLpPool.mintA,
        symbol: selectedLpPool.symbolA,
        name: selectedLpPool.symbolA,
        decimals: selectedLpPool.decimalsA,
        supply: 0n,
      });
      setTokenB({
        mint: selectedLpPool.mintB,
        symbol: selectedLpPool.symbolB,
        name: selectedLpPool.symbolB,
        decimals: selectedLpPool.decimalsB,
        supply: 0n,
      });

      const shareDecimal = parseFloat(selectedLpPool.sharePercent) / 100;

      const pos = {
        lpBalance: selectedLpPool.lpBalance,
        lpBalanceRaw: selectedLpPool.lpBalanceRaw,
        sharePercent: selectedLpPool.sharePercent,
        valueA:
          p.lpSupply > 0n
            ? formatAmount(
                (selectedLpPool.lpBalanceRaw * p.reserveA) / p.lpSupply,
                selectedLpPool.decimalsA,
              )
            : '0',
        valueB:
          p.lpSupply > 0n
            ? formatAmount(
                (selectedLpPool.lpBalanceRaw * p.reserveB) / p.lpSupply,
                selectedLpPool.decimalsB,
              )
            : '0',
      };
      setUserPosition(pos);

      // Calculate Fee Earned (Estimated)
      const feeRateDecimal = selectedLpPool.tradeFeeRate / 1_000_000;
      const earnedA = Number(p.reserveA) * feeRateDecimal * shareDecimal;
      const earnedB = Number(p.reserveB) * feeRateDecimal * shareDecimal;
      setFeeEarned({
        tokenA: (earnedA / Math.pow(10, selectedLpPool.decimalsA)).toFixed(6),
        tokenB: (earnedB / Math.pow(10, selectedLpPool.decimalsB)).toFixed(6),
      });
    }
  }, [selectedLpPool, activeTab]);

  // Remove preview
  useEffect(() => {
    if (!userPosition || !pool) {
      setRemovePreview(null);
      return;
    }
    const lpToBurn = (userPosition.lpBalanceRaw * BigInt(removePercent)) / 100n;
    const { outA, outB } = calcRemoveOutput(pool, lpToBurn);
    setRemovePreview({
      outA: tokenA ? formatAmount(outA, tokenA.decimals) : '—',
      outB: tokenB ? formatAmount(outB, tokenB.decimals) : '—',
    });
  }, [removePercent, userPosition, pool, tokenA, tokenB]);

  // ─── TX ERROR HANDLER ─────────────────────────────────────
  function handleTxError(err: unknown) {
    console.error('[Liquidity Error Full Object]', err);
    let friendly = 'Terjadi kesalahan tidak terduga.';

    if (err instanceof Error) {
      friendly = err.message;
    } else if (typeof err === 'string') {
      friendly = err;
    } else if (typeof err === 'object' && err !== null) {
      const anyErr = err as any;
      // Try to extract from various common Solana error structures
      friendly =
        anyErr.message ||
        anyErr.reason ||
        anyErr.error?.message ||
        anyErr.err?.message ||
        JSON.stringify(err);

      // Extract logs if available
      if (anyErr.logs && Array.isArray(anyErr.logs)) {
        // Transaction logs remain server-side only; not sent to client
        const errorLog = anyErr.logs.find((l: string) => l.includes('Error:'));
        if (errorLog) {
          friendly = `Blockchain Error: ${errorLog.split('Error:')[1].trim()}`;
        } else {
          // Check for custom program errors in logs
          const customErr = anyErr.logs.find((l: string) => l.includes('custom program error:'));
          if (customErr) {
            const code = customErr.split('custom program error:')[1].trim();
            if (code === '0x11') friendly = 'Slippage Error: Harga berubah terlalu cepat.';
            else if (code === '0x1') friendly = 'Saldo tidak cukup untuk biaya transaksi.';
            else friendly = `Program Error: ${code}`;
          }
        }
      }
    }

    const lowerFriendly = friendly.toLowerCase();
    if (friendly.includes('403')) friendly = 'RPC error 403 — Gunakan RPC private.';
    else if (lowerFriendly.includes('insufficient') || lowerFriendly.includes('0x1')) {
      friendly = 'Saldo tidak cukup! Pastikan saldo SOL dan Token mencukupi.';
    } else if (friendly.includes('rejected')) friendly = 'Transaksi dibatalkan.';
    else if (friendly.includes('User rejected')) friendly = 'Transaksi ditolak di wallet.';
    else if (friendly.includes('0x1771')) friendly = 'Slippage Error (0x1771).';
    else if (lowerFriendly.includes('bounds'))
      friendly = 'Harga di luar jangkauan (Price out of bounds).';
    else if (lowerFriendly.includes('blockhash not found'))
      friendly = 'Blockhash kadaluarsa, silakan coba lagi.';
    else if (lowerFriendly.includes('too many requests'))
      friendly = 'RPC Rate Limit — Tunggu sebentar atau ganti RPC.';

    setErrorMsg(friendly);
    setTxStatus('error');
    setTxMsg('');
  }

  const handleAddLiquidity = useCallback(async () => {
    if (!connected || !publicKey || !signTransaction) {
      setErrorMsg('Hubungkan wallet terlebih dahulu!');
      return;
    }
    setIsLoading(true);
    if (!tokenA) {
      setErrorMsg('Token A tidak valid!');
      setIsLoading(false);
      return;
    }
    if (!tokenB) {
      setErrorMsg('Token B tidak valid!');
      setIsLoading(false);
      return;
    }

    const valA = parseFloat(amountA);
    const valB = parseFloat(amountB);

    if (!amountA || isNaN(valA) || valA <= 0) {
      setErrorMsg('Masukkan jumlah Token A!');
      setIsLoading(false);
      return;
    }
    if (!amountB || isNaN(valB) || valB <= 0) {
      setErrorMsg('Masukkan jumlah Token B!');
      setIsLoading(false);
      return;
    }

    // Balance Check
    const balA = parseFloat(balanceA.replace('—', '0'));
    const balB = parseFloat(balanceB.replace('—', '0'));

    if (valA > balA) {
      setErrorMsg(`Saldo ${tokenA.symbol} tidak cukup! (Punya: ${balanceA})`);
      setIsLoading(false);
      return;
    }
    if (valB > balB) {
      setErrorMsg(`Saldo ${tokenB.symbol} tidak cukup! (Punya: ${balanceB})`);
      setIsLoading(false);
      return;
    }

    // Supply Check for Token B (prevent adding more than exists)
    if (tokenB.supply && tokenB.supply > 0n) {
      const rawB = toRaw(amountB, tokenB.decimals);
      if (rawB > tokenB.supply) {
        setErrorMsg(
          `Jumlah ${tokenB.symbol} melebihi total supply (${formatAmount(tokenB.supply, tokenB.decimals)})!`,
        );
        setIsLoading(false);
        return;
      }
    }

    setErrorMsg('');
    setTxStatus('building');
    setTxSig('');

    try {
      const config = {
        connection: activeConn,
        publicKey,
        sendTransaction,
        signTransaction,
        tokenAMint: tokenA.mint,
        tokenBMint: tokenB.mint,
        tokenADecimals: tokenA.decimals,
        tokenBDecimals: tokenB.decimals,
        amountA,
        amountB,
        feeTierIndex: feeConfigIndex,
        network,
      };

      let result;
      if (pool && pool.exists) {
        setTxMsg(`Menambahkan likuiditas ke Raydium...`);
        result = await executeAddLiquidity(selectedDex, { ...config, poolId: pool.poolId });
      } else {
        setTxMsg(`Membuat pool baru di Raydium...`);
        result = await executeCreatePool(selectedDex, config);
      }

      setTxSig(result.signature);
      setTxStatus('success');
      setTxMsg('');
      setAmountA('');
      setAmountB('');
      showToast('Likuiditas berhasil ditambahkan!', 'success');

      // Lock Liquidity Logic
      if (lockMonths > 0 && pool) {
        try {
          const lockUntilMs = Date.now() + lockMonths * 30 * 24 * 60 * 60 * 1000;
          // Fetch LP balance yang baru diterima
          const lpAta = await getAssociatedTokenAddress(new PublicKey(pool.lpMint), publicKey!);
          const lpInfo = await activeConn.getTokenAccountBalance(lpAta);
          const lpRaw = BigInt(lpInfo.value.amount);

          setTxMsg('🔒 Mengunci LP token...');
          const adapter = DEX_ADAPTERS[selectedDex];
          if (adapter && adapter.lockLpTokens) {
            const lockSig = await adapter.lockLpTokens(
              activeConn,
              publicKey!,
              signTransaction!,
              pool.lpMint,
              lpRaw,
              lockUntilMs,
            );
            setLockInfo({
              lockedUntil: lockUntilMs,
              lockTx: lockSig,
              lpAmount: lpInfo.value.uiAmountString || '0',
            });
          }
          setTxMsg('');
        } catch (e) {
          console.error('Lock LP error (non-fatal):', e);
          // Lock gagal tidak batalkan add liquidity
        }
      }
    } catch (err) {
      handleTxError(err);
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- balanceA/balanceB read on submit via latest state; adding them would recreate the callback each keystroke
  }, [
    connected,
    publicKey,
    signTransaction,
    tokenA,
    tokenB,
    amountA,
    amountB,
    pool,
    feeConfigIndex,
    network,
    selectedDex,
    activeConn,
    sendTransaction,
    lockMonths,
  ]);

  // ─── REMOVE LIQUIDITY ─────────────────────────────────────
  const handleRemoveLiquidity = useCallback(async () => {
    if (!connected || !publicKey || !signTransaction) {
      setErrorMsg('Hubungkan wallet terlebih dahulu!');
      return;
    }

    const targetPool = pool;
    const targetPos = userPosition;

    if (!targetPool || !targetPool.exists) {
      setErrorMsg('Pool tidak ditemukan!');
      return;
    }
    if (!targetPos) {
      setErrorMsg('Kamu tidak punya LP token!');
      return;
    }

    if (lockInfo && lockInfo.lockedUntil > Date.now()) {
      const unlockDate = new Date(lockInfo.lockedUntil).toLocaleDateString('id-ID');
      setErrorMsg(`🔒 LP masih terkunci hingga ${unlockDate}!`);
      return;
    }

    const lpToBurn = (targetPos.lpBalanceRaw * BigInt(removePercent)) / 100n;
    if (lpToBurn <= 0n) {
      setErrorMsg('Jumlah LP token tidak valid!');
      return;
    }

    setErrorMsg('');
    setTxStatus('building');
    setTxSig('');

    try {
      setTxMsg(`Menghapus likuiditas dari Raydium...`);

      const config = {
        connection: activeConn,
        publicKey,
        sendTransaction,
        signTransaction,
        tokenAMint: tokenA?.mint || '',
        tokenBMint: tokenB?.mint || '',
        tokenADecimals: tokenA?.decimals || 9,
        tokenBDecimals: tokenB?.decimals || 9,
        amountA: '0',
        amountB: '0',
        feeTierIndex: targetPool.feeConfigIndex || 0,
        network,
        poolId: targetPool.poolId || '',
        lpAmount: lpToBurn.toString(),
      };

      const result = await executeRemoveLiquidity(selectedDex, config);
      setTxSig(result.signature);
      setTxStatus('success');
      setTxMsg('');
      showToast('Likuiditas berhasil dicabut!', 'success');
      // Refresh LP positions after successful remove
      if (publicKey && connected) {
        setScanningPools(true);
        scanWalletLpPools(activeConn, publicKey, network)
          .then((pools) => {
            setDetectedPools(pools);
            setSelectedLpPool(pools[0] ?? null);
          })
          .finally(() => setScanningPools(false));
      }
    } catch (err) {
      handleTxError(err);
      showToast('Gagal mencabut likuiditas.', 'error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- feeConfigIndex/selectedLpPool listed defensively; removing them changes nothing (unused in callback)
  }, [
    connected,
    publicKey,
    signTransaction,
    pool,
    userPosition,
    removePercent,
    network,
    selectedDex,
    activeConn,
    sendTransaction,
    tokenA,
    tokenB,
    feeConfigIndex,
    selectedLpPool,
    lockInfo,
  ]);

  // ─── BIDIRECTIONAL LIQUIDITY CALCULATOR ─────────────────────
  const handleAmountAChange = (val: string) => {
    setAmountA(val);
    if (val && !isNaN(parseFloat(val)) && parseFloat(val) > 0) {
      if (targetPriceUsd && parseFloat(targetPriceUsd) > 0) {
        try {
          const sol = new Decimal(val);
          const priceUsd = new Decimal(targetPriceUsd);
          const neededToken = sol.mul(solPrice).div(priceUsd);
          setAmountB(neededToken.toFixed(0));
        } catch {}
      } else if (amountB && parseFloat(amountB) > 0) {
        // Calculate target price based on ratio
        const price = (parseFloat(val) * solPrice) / parseFloat(amountB);
        setTargetPriceUsd(price.toFixed(10).replace(/\.?0+$/, ''));
      }
    }
  };

  const handleAmountBChange = (val: string) => {
    setAmountB(val);
    if (val && !isNaN(parseFloat(val)) && parseFloat(val) > 0) {
      if (targetPriceUsd && parseFloat(targetPriceUsd) > 0) {
        try {
          const token = new Decimal(val);
          const priceUsd = new Decimal(targetPriceUsd);
          const neededSol = token.mul(priceUsd).div(solPrice);
          setAmountA(neededSol.toFixed(9).replace(/\.?0+$/, ''));
        } catch {}
      } else if (amountA && parseFloat(amountA) > 0) {
        // Calculate target price based on ratio
        const price = (parseFloat(amountA) * solPrice) / parseFloat(val);
        setTargetPriceUsd(price.toFixed(10).replace(/\.?0+$/, ''));
      }
    }
  };

  const handleTargetPriceChange = (val: string) => {
    const cleanVal = val.replace(',', '.');
    setTargetPriceUsd(cleanVal);
    if (cleanVal && !isNaN(parseFloat(cleanVal)) && parseFloat(cleanVal) > 0) {
      if (amountB && parseFloat(amountB) > 0) {
        try {
          const tokenBAmount = new Decimal(amountB);
          const tokenPriceInSol = new Decimal(cleanVal).div(solPrice);
          const totalSolRequired = tokenBAmount.mul(tokenPriceInSol);
          setAmountA(totalSolRequired.toFixed(9).replace(/\.?0+$/, ''));
        } catch {}
      } else if (amountA && parseFloat(amountA) > 0) {
        try {
          const solAmount = new Decimal(amountA);
          const priceUsd = new Decimal(cleanVal);
          const neededToken = solAmount.mul(solPrice).div(priceUsd);
          setAmountB(neededToken.toFixed(0));
        } catch {}
      }
    }
  };

  // ─── RENDER ───────────────────────────────────────────────
  const cardCls = 'bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-4';
  const labelCls = 'text-gem-muted text-[11px] uppercase tracking-[.06em]';
  const inputCls =
    'w-full box-border bg-[#111] border border-gem-border text-gem-text px-3 py-2.5 rounded-lg text-xs font-mono outline-none focus:border-gem-amber';
  const amtInputCls =
    'w-full box-border bg-[#0d0d0d] border border-gem-border text-gem-text pl-3 pr-12 py-2.5 rounded-lg text-lg font-mono outline-none focus:border-gem-amber';

  return (
    <div className="bg-gem-bg text-gem-text min-h-screen">
      <Header onSwapOpen={() => setIsSwapOpen(true)} />

      <div className="max-w-[840px] mx-auto px-5 pt-20 pb-16">
        {/* Title + Network */}
        <div className="flex justify-between items-center mb-5">
          <div>
            <h1 className="text-xl font-bold m-0 flex items-center gap-2">
              Liquidity Pool
              <span className="text-[10px] bg-gem-card px-1.5 py-0.5 rounded text-gem-subtle font-normal">
                v2.1
              </span>
            </h1>
            <p className="text-gem-subtle text-xs mt-0.5 mb-0">Raydium CPMM Manager</p>
          </div>
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-md border ${
              network === 'mainnet'
                ? 'bg-gem-green/10 border-gem-green text-gem-green'
                : 'bg-gem-blue/10 border-gem-blue text-gem-blue'
            }`}
          >
            {networkLabel || (network === 'mainnet' ? 'Mainnet' : 'Devnet')}
          </span>
        </div>

        {/* TAB BUTTONS */}
        <div className="flex flex-row gap-3 mb-4 relative z-10">
          <Button
            onClick={() => {
              setActiveTab('add');
              setErrorMsg('');
              setTxStatus('idle');
              setTxSig('');
            }}
            variant={activeTab === 'add' ? 'primary' : 'secondary'}
            size="md"
            aria-label="Add liquidity tab"
          >
            Add Liquidity
          </Button>

          <Button
            onClick={() => {
              setActiveTab('remove');
              setErrorMsg('');
              setTxStatus('idle');
              setTxSig('');
            }}
            variant={activeTab === 'remove' ? 'primary' : 'secondary'}
            size="md"
            aria-label="Remove liquidity tab"
          >
            Remove Liquidity
          </Button>
        </div>

        <div className="liquidity-grid">
          <div className="flex flex-col gap-4">
            {activeTab === 'add' ? (
              <>
                {/* Token A */}
                <div className={cardCls}>
                  <div className="flex justify-between mb-2.5">
                    <label className={labelCls}>Token A (Base)</label>
                    {tokenA && publicKey && (
                      <span className="text-gem-green text-[11px]">Balance: {balanceA}</span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={mintAInput}
                    onChange={(e) => setMintAInput(e.target.value)}
                    placeholder="Mint address Token A (default: SOL)"
                    className={`${inputCls} mb-3`}
                  />
                  {tokenA && (
                    <div className="relative">
                      <input
                        type="number"
                        value={amountA}
                        onChange={(e) => handleAmountAChange(e.target.value)}
                        placeholder="0.00"
                        className={amtInputCls}
                      />
                      <button
                        onClick={() => setAmountA(balanceA !== '—' ? balanceA : '')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-none text-gem-amber text-[11px] cursor-pointer font-bold"
                      >
                        MAX
                      </button>
                    </div>
                  )}
                </div>

                {/* Token B */}
                <div className={cardCls}>
                  <div className="flex justify-between mb-2.5">
                    <label className={labelCls}>Token B (Quote)</label>
                    {tokenB && publicKey && (
                      <span className="text-gem-green text-[11px]">Balance: {balanceB}</span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={mintBInput}
                    onChange={(e) => setMintBInput(e.target.value)}
                    placeholder="Paste mint address / CA token..."
                    className={`${inputCls} mb-3`}
                  />
                  {tokenB && (
                    <div className="flex flex-col gap-3">
                      <div className="relative">
                        <input
                          type="number"
                          value={amountB}
                          onChange={(e) => handleAmountBChange(e.target.value)}
                          placeholder="0.00"
                          className={amtInputCls}
                        />
                        <button
                          onClick={() => setAmountB(balanceB !== '—' ? balanceB : '')}
                          className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-none text-gem-amber text-[11px] cursor-pointer font-bold"
                        >
                          MAX
                        </button>
                      </div>
                      <div>
                        <label className={`${labelCls} text-gem-amber block mb-1.5`}>
                          Target Price (USD)
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={targetPriceUsd}
                          onChange={(e) => handleTargetPriceChange(e.target.value)}
                          placeholder="0.00"
                          className={amtInputCls}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Lock Duration Card */}
                {activeTab === 'add' && (
                  <div className={cardCls}>
                    <label className={`${labelCls} block mb-2.5`}>🔒 LOCK LIKUIDITAS</label>
                    <div className="text-gem-muted text-[11px] mb-3">
                      LP token dikunci di escrow — tidak bisa dicabut sebelum waktu berakhir
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { label: 'Fleksibel', months: 0 },
                        { label: '1 Bulan', months: 1 },
                        { label: '3 Bulan', months: 3 },
                        { label: '6 Bulan', months: 6 },
                        { label: '1 Tahun', months: 12 },
                        { label: '3 Tahun', months: 36 },
                        { label: '5 Tahun', months: 60 },
                      ].map((opt) => (
                        <button
                          key={opt.months}
                          onClick={() => setLockMonths(opt.months)}
                          className={`px-3.5 py-1.5 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                            lockMonths === opt.months
                              ? 'bg-gem-amber border-none text-black'
                              : 'bg-transparent border border-gem-amber text-gem-amber'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    {lockMonths > 0 && (
                      <div className="mt-2.5 text-gem-green text-[11px]">
                        ✅ LP akan dikunci hingga:{' '}
                        {new Date(
                          Date.now() + lockMonths * 30 * 24 * 60 * 60 * 1000,
                        ).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </div>
                    )}
                    {lockMonths === 0 && (
                      <div className="mt-2.5 text-gem-muted text-[11px]">
                        ⚠ Fleksibel — LP dapat dicabut kapan saja
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col gap-4">
                <div className={cardCls}>
                  <div className="flex justify-between items-center mb-3">
                    <label className={labelCls}>DETECTED LP POSITIONS</label>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        if (!publicKey || !connected) return;
                        setScanningPools(true);
                        setSelectedLpPool(null);
                        scanWalletLpPools(activeConn, publicKey, network)
                          .then((pools) => {
                            setDetectedPools(pools);
                            if (pools.length > 0) setSelectedLpPool(pools[0]);
                          })
                          .finally(() => setScanningPools(false));
                      }}
                      disabled={scanningPools || !connected}
                      aria-label="Refresh LP positions"
                    >
                      {scanningPools ? '...' : 'Refresh'}
                    </Button>
                  </div>

                  {/* Skeleton loaders */}
                  {scanningPools ? (
                    <div className="flex flex-col gap-2">
                      {[1, 2].map((i) => (
                        <div
                          key={i}
                          className="p-3 rounded-lg bg-[#111] border border-gem-border animate-pulse"
                        >
                          <div className="flex justify-between mb-2">
                            <div className="w-[120px] h-3.5 rounded bg-gem-card" />
                            <div className="w-[60px] h-3.5 rounded bg-gem-card" />
                          </div>
                          <div className="w-[160px] h-2.5 rounded bg-gem-bg" />
                        </div>
                      ))}
                    </div>
                  ) : /* Empty state */
                  detectedPools.length === 0 ? (
                    <div className="py-8 px-5 text-center">
                      <div className="text-3xl mb-3 opacity-30">💧</div>
                      <div className="text-gem-muted text-sm mb-1">
                        Belum ada posisi likuiditas.
                      </div>
                      <div className="text-gem-subtle text-[11px] mb-4">
                        Tambah likuiditas untuk memulai.
                      </div>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setActiveTab('add');
                          setErrorMsg('');
                          setTxStatus('idle');
                          setTxSig('');
                        }}
                        aria-label="Switch to add liquidity tab"
                      >
                        Add Liquidity
                      </Button>
                    </div>
                  ) : (
                    /* Pool cards */
                    <div className="flex flex-col gap-2">
                      {detectedPools.map((lp) => (
                        <div
                          key={lp.poolId}
                          onClick={() => setSelectedLpPool(lp)}
                          className={`p-3 rounded-lg cursor-pointer transition-all ${
                            selectedLpPool?.poolId === lp.poolId
                              ? 'bg-gem-card border border-gem-amber'
                              : 'bg-[#111] border border-gem-border hover:border-gem-border-subtle'
                          }`}
                        >
                          <div className="flex justify-between items-center mb-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-gem-text text-[13px]">
                                {lp.poolName}
                              </span>
                              <span className="text-[9px] text-gem-muted bg-gem-bg border border-gem-border px-1.5 py-px rounded">
                                CPMM
                              </span>
                            </div>
                            <span className="text-gem-green text-xs font-bold">
                              {lp.lpBalance} LP
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                copyToClipboard(lp.poolId);
                                showToast('Pool ID disalin!', 'info');
                              }}
                              className="bg-transparent border-none text-gem-subtle text-[10px] cursor-pointer p-0 font-mono"
                            >
                              {shortAddr(lp.poolId)} ⎘
                            </button>
                            <span className="text-gem-muted text-[10px]">
                              Share: {lp.sharePercent}%
                            </span>
                          </div>
                          {lp.lpSupply > 0n && (
                            <div className="flex gap-3 mt-1.5 text-[10px] text-gem-subtle">
                              <span>
                                {lp.symbolA}:{' '}
                                {formatAmount(
                                  (lp.lpBalanceRaw * lp.reserveA) / lp.lpSupply,
                                  lp.decimalsA,
                                )}
                              </span>
                              <span>
                                {lp.symbolB}:{' '}
                                {formatAmount(
                                  (lp.lpBalanceRaw * lp.reserveB) / lp.lpSupply,
                                  lp.decimalsB,
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {selectedLpPool && (
                  <div className={cardCls}>
                    <label className={`${labelCls} block mb-2.5`}>JUMLAH PENARIKAN</label>
                    <div className="flex flex-col gap-4">
                      <div className="flex gap-2">
                        {[25, 50, 75, 100].map((p) => (
                          <button
                            key={p}
                            onClick={() => setRemovePercent(p)}
                            className={`flex-1 py-2 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                              removePercent === p
                                ? 'bg-gem-amber border-none text-black'
                                : 'bg-transparent border border-gem-amber text-gem-amber'
                            }`}
                          >
                            {p}%
                          </button>
                        ))}
                      </div>

                      <div className="relative">
                        <input
                          type="text"
                          value={
                            /* eslint-disable-next-line jsx-a11y/role-supports-aria-props */
                            formatAmount(
                              (selectedLpPool.lpBalanceRaw * BigInt(removePercent)) / 100n,
                              selectedLpPool.lpDecimals,
                            )
                          }
                          readOnly
                          className={amtInputCls}
                        />
                        <button
                          onClick={() => setRemovePercent(100)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-none text-gem-amber text-[11px] cursor-pointer font-bold"
                        >
                          MAX
                        </button>
                      </div>

                      {removePreview && (
                        <div className="bg-[#0d0d0d] p-3 rounded-lg border border-gem-border">
                          <div className="flex justify-between mb-1">
                            <span className="text-gem-muted text-xs">You will receive:</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span>{selectedLpPool.symbolA}</span>
                            <span className="text-gem-green">+{removePreview.outA}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span>{selectedLpPool.symbolB}</span>
                            <span className="text-gem-green">+{removePreview.outB}</span>
                          </div>

                          {feeEarned && (
                            <div className="mt-3 pt-3 border-t border-gem-border">
                              <div className="text-gem-amber text-[11px] font-bold mb-1.5 flex items-center gap-1">
                                📈 ESTIMATED EARNED FEES
                              </div>
                              <div className="flex justify-between text-xs mb-0.5">
                                <span className="text-gem-muted">{selectedLpPool.symbolA}:</span>
                                <span className="text-gem-amber">+{feeEarned.tokenA}</span>
                              </div>
                              <div className="flex justify-between text-xs">
                                <span className="text-gem-muted">{selectedLpPool.symbolB}:</span>
                                <span className="text-gem-amber">+{feeEarned.tokenB}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Status & Action */}
            {errorMsg && <div className="text-negative text-xs mb-3">{errorMsg}</div>}
            {txMsg && <div className="text-info text-xs mb-3">{txMsg}</div>}

            {txStatus !== 'success' ? (
              activeTab === 'remove' && selectedLpPool ? (
                <div className="flex gap-2.5">
                  <Button
                    onClick={handleRemoveLiquidity}
                    disabled={!connected || isTxLoading}
                    variant="destructive"
                    className="flex-1"
                    aria-label="Remove liquidity"
                  >
                    {!connected
                      ? 'Connect Wallet'
                      : isTxLoading
                        ? 'Processing...'
                        : 'Cabut Liquidity'}
                  </Button>
                  <Button
                    onClick={() => {
                      if (!selectedLpPool) return;
                      setPrefillAddLiquidity({
                        tokenBMint: selectedLpPool.mintB,
                        poolId: selectedLpPool.poolId,
                        poolName: selectedLpPool.poolName,
                      });
                      setActiveTab('add');
                      setErrorMsg('');
                      setTxStatus('idle');
                      setTxSig('');
                    }}
                    disabled={isTxLoading}
                    variant="secondary"
                    className="flex-1"
                    aria-label="Add liquidity"
                  >
                    Tambah Liquidity
                  </Button>
                </div>
              ) : (
                <Button
                  onClick={activeTab === 'add' ? handleAddLiquidity : handleRemoveLiquidity}
                  disabled={!connected || isTxLoading}
                  variant="primary"
                  className="w-full"
                  aria-label={activeTab === 'add' ? 'Add liquidity' : 'Remove liquidity'}
                >
                  {!connected
                    ? 'Connect Wallet'
                    : isTxLoading
                      ? 'Processing...'
                      : activeTab === 'add'
                        ? 'Add Liquidity'
                        : 'Remove Liquidity'}
                </Button>
              )
            ) : (
              <div className="rounded-xl border border-positive bg-positive/5 p-5 text-center">
                <div className="mb-2.5 font-bold text-positive">Transaksi Berhasil!</div>
                <a
                  href={explorerTxUrl(txSig, DEFAULT_NETWORK)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gem-blue text-xs"
                >
                  Lihat di Explorer
                </a>

                {lockInfo && (
                  <div className="mt-3 p-2.5 bg-gem-green/5 border border-gem-green rounded-lg">
                    <div className="text-gem-green text-[11px] font-bold">🔒 LP Dikunci</div>
                    <div className="text-gem-muted text-[10px] mt-1">
                      Unlock:{' '}
                      {new Date(lockInfo.lockedUntil).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </div>
                    <a
                      href={explorerTxUrl(lockInfo.lockTx, DEFAULT_NETWORK)}
                      target="_blank"
                      className="text-gem-blue text-[10px]"
                    >
                      Lihat Lock TX
                    </a>
                  </div>
                )}

                <button
                  onClick={() => setTxStatus('idle')}
                  className="block w-full mt-2.5 bg-transparent border-none text-gem-subtle cursor-pointer"
                >
                  Kembali
                </button>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="flex flex-col gap-3.5">
            <div className={`${cardCls} text-[11px]`}>
              <div className="font-bold text-gem-text mb-2">ℹ Info DEX</div>
              <div className="text-gem-muted leading-relaxed">
                <strong>Raydium:</strong> Standar AMM, biaya rendah. Cocok untuk token baru dan
                likuiditas luas.
              </div>
            </div>
            <div className={`${cardCls} text-[11px] ${userPosition ? 'border-gem-blue/30' : ''}`}>
              <div
                className={`font-bold mb-3 ${userPosition ? 'text-gem-blue' : 'text-gem-muted'}`}
              >
                👤 Posisi Likuiditas Kamu
              </div>
              {!userPosition ? (
                <div className="text-gem-subtle text-[10px]">
                  Masukkan Token B untuk melihat posisi kamu
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between">
                    <span>LP Balance:</span>
                    <span className="text-gem-blue">{userPosition.lpBalance}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Share:</span>
                    <span className="text-gem-blue">{userPosition.sharePercent}%</span>
                  </div>
                  <div className="h-px bg-gem-border my-1" />
                  <div className="flex justify-between">
                    <span>Value {tokenA?.symbol}:</span>
                    <span>{userPosition.valueA}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Value {tokenB?.symbol}:</span>
                    <span>{userPosition.valueB}</span>
                  </div>

                  {feeEarned && (
                    <>
                      <div className="h-px bg-gem-border my-1" />
                      <div className="text-gem-amber text-[10px] font-bold mb-1">
                        📈 Estimasi Fee Earned
                      </div>
                      <div className="flex justify-between">
                        <span>Fee {tokenA?.symbol}:</span>
                        <span className="text-gem-green">+{feeEarned.tokenA}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Fee {tokenB?.symbol}:</span>
                        <span className="text-gem-green">+{feeEarned.tokenB}</span>
                      </div>
                      <div className="text-gem-subtle text-[9px] mt-1">
                        * Estimasi berdasarkan pool fee rate ({pool ? pool.tradeFeeRate / 10000 : 0}
                        %)
                      </div>
                    </>
                  )}

                  <Button
                    variant="destructive"
                    size="sm"
                    className="mt-2 w-full"
                    onClick={() => setActiveTab('remove')}
                    aria-label="Cabut liquidity"
                  >
                    Cabut Liquidity
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {isSwapOpen && <SwapModal token={null} onClose={() => setIsSwapOpen(false)} />}

      {/* Toast notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-[9999] px-4 py-3 rounded-lg text-sm font-bold max-w-xs shadow-xl ${
            toast.type === 'success'
              ? 'bg-gem-green/5 border border-gem-green text-gem-green'
              : toast.type === 'error'
                ? 'bg-gem-red/5 border border-gem-red text-gem-red'
                : 'bg-gem-blue/5 border border-gem-blue text-gem-blue'
          }`}
        >
          {toast.type === 'success' ? '✓ ' : toast.type === 'error' ? '✕ ' : 'i '}
          {toast.msg}
        </div>
      )}
    </div>
  );
}
