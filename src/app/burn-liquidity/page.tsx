'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '../../components/layout/Header';
import { SwapModal } from '../../components/swap/SwapModal';
import { GemButton } from '../../components/ui/GemButton';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey, Transaction } from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddress,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createCloseAccountInstruction,
  getMint,
  createBurnInstruction,
} from '@solana/spl-token';
import { explorerTxUrl } from '../../lib/explorer';
import { DEFAULT_NETWORK } from '../../lib/network/defaults';

// Known Raydium CPMM program IDs — a token is an LP token only if its
// mintAuthority equals one of these addresses.
const RAYDIUM_CPMM_MAINNET = 'CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C';
const RAYDIUM_CPMM_DEVNET = 'CPMDWBwJDtYax9qW7AyRuVC19Cc4L4Vcy4n2BHAbHkCW';

interface LiquidityPosition {
  poolAddress: string;
  poolName: string;
  dex: string;
  tokenASymbol: string;
  tokenAMint: string;
  tokenAAmount: number;
  tokenBSymbol: string;
  tokenBMint: string;
  tokenBAmount: number;
  lpTokenMint: string;
  lpTokenBalance: number;
  lpDecimals: number;
  valueUSD: number;
  poolType: 'standard' | 'concentrated';
}

interface BurnResult {
  success: boolean;
  txSignature?: string;
  burnedLpTokens: number;
  message: string;
}

export default function BurnLiquidityPage() {
  const { connection } = useConnection();
  const { publicKey, sendTransaction, connected } = useWallet();

  const [isSwapOpen, setIsSwapOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [positions, setPositions] = useState<LiquidityPosition[]>([]);
  const [selectedPosition, setSelectedPosition] = useState<LiquidityPosition | null>(null);
  const [burnPercentage, setBurnPercentage] = useState(100);
  const [burnAmount, setBurnAmount] = useState(0);
  const [burnResult, setBurnResult] = useState<BurnResult | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [confirmedBurn, setConfirmedBurn] = useState(false);

  /**
   * Returns true only when the token's mintAuthority is one of the known
   * Raydium CPMM program addresses. Never returns true for arbitrary tokens.
   */
  const isLPToken = async (
    _mint: PublicKey,
    mintInfo: Awaited<ReturnType<typeof getMint>>,
  ): Promise<boolean> => {
    const authority = mintInfo.mintAuthority?.toString();
    if (!authority) return false;
    return authority === RAYDIUM_CPMM_MAINNET || authority === RAYDIUM_CPMM_DEVNET;
  };

  // Scan LP positions dari wallet
  const scanLiquidityPositions = async () => {
    if (!publicKey || !connected) {
      alert('Please connect your wallet first!');
      return;
    }

    setIsScanning(true);
    setStatusMsg('Scanning for liquidity positions...');
    setPositions([]);

    try {
      const tokenAccounts = await connection.getParsedTokenAccountsByOwner(publicKey, {
        programId: TOKEN_PROGRAM_ID,
      });

      const lpPositions: LiquidityPosition[] = [];

      for (const account of tokenAccounts.value) {
        const parsedInfo = account.account.data.parsed.info;
        const tokenMint = new PublicKey(parsedInfo.mint);
        const balance = parsedInfo.tokenAmount.uiAmount;

        if (balance <= 0) continue;

        try {
          const mintInfo = await getMint(connection, tokenMint);
          if (await isLPToken(tokenMint, mintInfo)) {
            const position = await getLiquidityPositionInfo(tokenMint, balance, mintInfo.decimals);
            if (position) lpPositions.push(position);
          }
        } catch (err) {
          console.error('Error checking token:', tokenMint.toString(), err);
        }
      }

      setPositions(lpPositions);
      setStatusMsg(
        lpPositions.length > 0
          ? `Found ${lpPositions.length} LP position(s)`
          : 'No LP positions found',
      );
    } catch (err) {
      console.error('Error scanning positions:', err);
      setStatusMsg('Error scanning liquidity positions');
    } finally {
      setIsScanning(false);
    }
  };

  const getLiquidityPositionInfo = async (
    lpMint: PublicKey,
    balance: number,
    decimals: number,
  ): Promise<LiquidityPosition | null> => {
    try {
      return {
        poolAddress: lpMint.toString(),
        poolName: `LP Token ${lpMint.toString().slice(0, 8)}`,
        dex: 'Raydium',
        tokenASymbol: 'TOKEN A',
        tokenAMint: lpMint.toString(),
        tokenAAmount: balance,
        tokenBSymbol: 'TOKEN B',
        tokenBMint: lpMint.toString(),
        tokenBAmount: 0,
        lpTokenMint: lpMint.toString(),
        lpTokenBalance: balance,
        lpDecimals: decimals,
        valueUSD: balance * 0.1,
        poolType: 'standard',
      };
    } catch {
      return null;
    }
  };

  const handleSelectPosition = (position: LiquidityPosition) => {
    setSelectedPosition(position);
    setBurnPercentage(100);
    setBurnAmount(position.lpTokenBalance);
    setBurnResult(null);
    setConfirmedBurn(false);
  };

  useEffect(() => {
    if (selectedPosition) {
      setBurnAmount((selectedPosition.lpTokenBalance * burnPercentage) / 100);
    }
  }, [burnPercentage, selectedPosition]);

  const executeBurnLiquidity = async () => {
    if (!selectedPosition || !publicKey || !connected) {
      alert('Please select a position and connect wallet');
      return;
    }
    if (burnAmount <= 0) {
      alert('Please enter a valid burn amount');
      return;
    }

    setIsLoading(true);
    setStatusMsg('Preparing burn transaction...');

    try {
      const lpMint = new PublicKey(selectedPosition.lpTokenMint);
      const userLPAccount = await getAssociatedTokenAddress(
        lpMint,
        publicKey,
        false,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID,
      );

      // Use real decimals from the LP token mint, never hardcoded.
      const burnRawAmount = BigInt(
        Math.floor(burnAmount * Math.pow(10, selectedPosition.lpDecimals)),
      );
      const transaction = new Transaction();

      transaction.add(
        createBurnInstruction(
          userLPAccount,
          lpMint,
          publicKey,
          burnRawAmount,
          [],
          TOKEN_PROGRAM_ID,
        ),
      );

      if (burnPercentage === 100) {
        transaction.add(
          createCloseAccountInstruction(userLPAccount, publicKey, publicKey, [], TOKEN_PROGRAM_ID),
        );
      }

      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = publicKey;

      setStatusMsg('Waiting for wallet signature...');
      const signature = await sendTransaction(transaction, connection);

      setStatusMsg('Confirming transaction...');
      await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        'confirmed',
      );

      setBurnResult({
        success: true,
        txSignature: signature,
        burnedLpTokens: burnAmount,
        message: `Successfully burned ${burnAmount.toFixed(4)} LP tokens`,
      });
      setStatusMsg('');
      setConfirmedBurn(true);
      setTimeout(() => scanLiquidityPositions(), 2000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setBurnResult({ success: false, burnedLpTokens: 0, message: `Burn failed: ${msg}` });
      setStatusMsg('');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="bg-gem-bg text-gem-text min-h-screen"
      style={{ fontFamily: "'Trebuchet MS', Verdana, Geneva, sans-serif" }}
    >
      <Header onSwapOpen={() => setIsSwapOpen(true)} />

      <div
        style={{
          paddingTop: 96,
          paddingBottom: 60,
          paddingLeft: 16,
          paddingRight: 16,
          maxWidth: 1280,
          margin: '0 auto',
        }}
      >
        {/* Page Header */}
        <div className="mb-6">
          <h1 className="text-gem-text font-bold mb-1.5" style={{ fontSize: 24 }}>
            Burn Liquidity
            <span className="text-gem-red text-sm font-normal ml-3">
              PERMANENTLY REMOVE LIQUIDITY
            </span>
          </h1>
          <p className="text-gem-subtle text-xs m-0">
            Burn LP tokens to permanently remove liquidity from pools. This action is IRREVERSIBLE.
          </p>
        </div>

        {/* Warning Banner */}
        <div className="bg-gem-red/10 border border-gem-red rounded flex gap-3 items-start mb-6 px-4 py-3.5">
          <div className="text-gem-red text-sm font-bold flex-shrink-0">WARNING</div>
          <div>
            <strong className="text-gem-red text-sm">IRREVERSIBLE ACTION</strong>
            <p className="text-gem-muted text-xs mt-1 mb-0">
              Burning liquidity permanently removes your LP tokens from circulation. You will NOT be
              able to recover the liquidity or claim any future fees. Make sure you understand the
              consequences before proceeding.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left — Liquidity Positions */}
          <div className="bg-gem-card border border-gem-border-subtle rounded p-5">
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-gem-amber font-bold m-0 text-sm">LP Positions</h2>
              <GemButton
                onClick={scanLiquidityPositions}
                disabled={isScanning || !connected}
                size="sm"
                variant="default"
              >
                {isScanning ? 'Scanning...' : 'Scan Now'}
              </GemButton>
            </div>

            {!connected && (
              <div className="text-center py-10 text-gem-subtle text-xs">
                Connect wallet to view your liquidity positions
              </div>
            )}

            {connected && isScanning && (
              <div className="text-center py-10">
                <div className="text-gem-amber text-xl mb-2">...</div>
                <div className="text-gem-muted text-xs">{statusMsg}</div>
              </div>
            )}

            {connected && !isScanning && positions.length === 0 && (
              <div className="text-center py-10">
                <div className="text-sm text-gem-subtle mb-2.5">No positions</div>
                <div className="text-gem-muted text-xs">
                  No Raydium CPMM LP tokens found in your wallet
                </div>
                <div className="text-gem-subtle text-[11px] mt-1.5">
                  Add liquidity on Raydium CPMM first
                </div>
              </div>
            )}

            {connected && positions.length > 0 && (
              <div className="flex flex-col gap-2.5">
                {positions.map((pos, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleSelectPosition(pos)}
                    className={`rounded-lg p-3.5 cursor-pointer transition-colors ${
                      selectedPosition?.lpTokenMint === pos.lpTokenMint
                        ? 'bg-gem-blue/10 border border-gem-amber'
                        : 'bg-gem-bg border border-gem-border hover:border-gem-border-subtle'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-2">
                      <div>
                        <span className="text-xs font-bold text-gem-amber">{pos.dex}</span>
                        <span className="text-[10px] text-gem-subtle ml-1.5">{pos.poolType}</span>
                      </div>
                      <span className="text-[11px] text-gem-green">
                        ≈ ${pos.valueUSD.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-gem-muted">LP Tokens:</span>
                      <span className="text-gem-text font-bold font-mono">
                        {pos.lpTokenBalance.toFixed(6)}
                      </span>
                    </div>
                    <div className="text-[10px] text-gem-subtle font-mono">
                      {pos.poolAddress.slice(0, 12)}...{pos.poolAddress.slice(-8)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {statusMsg && !isScanning && (
              <div className="mt-3 text-[11px] text-gem-muted text-center">{statusMsg}</div>
            )}
          </div>

          {/* Right — Burn Configuration */}
          <div className="bg-gem-card border border-gem-border-subtle rounded p-5">
            <h2 className="text-gem-red font-bold text-sm mb-4 mt-0">Burn Configuration</h2>

            {!selectedPosition ? (
              <div className="text-center py-10 text-gem-subtle text-xs">
                Select a liquidity position from the left panel
              </div>
            ) : (
              <>
                {/* Selected Position Info */}
                <div className="bg-gem-bg rounded-lg p-3.5 mb-5">
                  <div className="text-gem-muted text-[11px] mb-1.5">SELECTED POSITION</div>
                  <div className="text-gem-amber font-bold text-sm mb-1">
                    {selectedPosition.dex}
                  </div>
                  <div className="text-gem-muted text-xs">
                    LP Tokens: {selectedPosition.lpTokenBalance.toFixed(6)}
                  </div>
                  <div className="text-gem-subtle text-[10px] font-mono mt-1.5">
                    {selectedPosition.lpTokenMint.slice(0, 22)}...
                  </div>
                </div>

                {/* Burn Percentage Slider */}
                <div className="mb-5">
                  <label className="text-[11px] text-gem-muted mb-2 block">
                    Burn Percentage: <strong className="text-gem-red">{burnPercentage}%</strong>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={burnPercentage}
                    onChange={(e) => setBurnPercentage(parseInt(e.target.value))}
                    className="w-full h-1.5 rounded bg-gem-border accent-gem-red"
                  />
                  <div className="flex justify-between mt-2 gap-1">
                    {[0, 25, 50, 75, 100].map((p) => (
                      <button
                        key={p}
                        onClick={() => setBurnPercentage(p)}
                        className={`flex-1 py-1 rounded text-[11px] cursor-pointer transition-colors ${
                          burnPercentage === p
                            ? 'bg-gem-red border-none text-white'
                            : 'bg-gem-bg border border-gem-border text-gem-muted hover:border-gem-border-subtle'
                        }`}
                      >
                        {p}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Burn Amount Display */}
                <div className="bg-gem-bg rounded-lg p-3.5 mb-5 border border-gem-red/20">
                  <div className="text-gem-muted text-[11px] mb-1.5">AMOUNT TO BURN</div>
                  <div className="text-2xl font-bold text-gem-red font-mono">
                    {burnAmount.toFixed(6)} LP
                  </div>
                  <div className="text-gem-subtle text-[11px] mt-1">
                    {burnPercentage === 100
                      ? '(Full position — account will be closed)'
                      : `(${burnPercentage}% of position)`}
                  </div>
                </div>

                {/* Confirmation Checkbox */}
                <div className="mb-5">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmedBurn}
                      onChange={(e) => setConfirmedBurn(e.target.checked)}
                      className="w-4 h-4"
                    />
                    <span className="text-xs text-gem-red">
                      I understand that burning liquidity is IRREVERSIBLE
                    </span>
                  </label>
                </div>

                {/* Burn Result */}
                {burnResult && (
                  <div
                    className={`rounded p-3 mb-3.5 border ${
                      burnResult.success
                        ? 'bg-gem-green/5 border-gem-green'
                        : 'bg-gem-red/5 border-gem-red'
                    }`}
                  >
                    <div
                      className={`text-xs ${burnResult.success ? 'text-gem-green' : 'text-gem-red'}`}
                    >
                      {burnResult.success ? 'OK: ' : 'FAILED: '}
                      {burnResult.message}
                    </div>
                    {burnResult.txSignature && (
                      <a
                        href={explorerTxUrl(burnResult.txSignature, DEFAULT_NETWORK)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gem-blue text-[11px] mt-2 inline-block"
                      >
                        View on Explorer →
                      </a>
                    )}
                  </div>
                )}

                {/* Burn Button */}
                <GemButton
                  onClick={() => {
                    if (!confirmedBurn) {
                      alert(
                        'Please confirm that you understand the risks by checking the box above',
                      );
                      return;
                    }
                    executeBurnLiquidity();
                  }}
                  disabled={isLoading || burnAmount <= 0}
                  variant="red"
                  className="w-full !py-3 !text-sm"
                >
                  {isLoading ? `${statusMsg || 'Processing...'}` : 'Burn Liquidity'}
                </GemButton>

                {statusMsg && !isLoading && (
                  <div className="text-gem-muted text-[11px] text-center mt-2.5">{statusMsg}</div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Info Section */}
        <div className="bg-gem-surface border border-gem-border-subtle rounded mt-6 p-4">
          <h3 className="text-gem-amber font-bold text-xs mb-3 mt-0">
            What happens when you burn liquidity?
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <div className="text-[11px] font-bold text-gem-green mb-1.5">Good for:</div>
              <ul className="text-[11px] text-gem-muted pl-4 m-0 leading-7 list-disc">
                <li>Increasing token scarcity</li>
                <li>Building holder trust</li>
                <li>Reducing circulating supply</li>
                <li>Creating deflationary mechanics</li>
              </ul>
            </div>
            <div>
              <div className="text-[11px] font-bold text-gem-red mb-1.5">You lose:</div>
              <ul className="text-[11px] text-gem-muted pl-4 m-0 leading-7 list-disc">
                <li>Ability to remove liquidity</li>
                <li>Future fee earnings</li>
                <li>Trading flexibility</li>
                <li>LP tokens permanently</li>
              </ul>
            </div>
            <div>
              <div className="text-[11px] font-bold text-gem-text mb-1.5">Use cases:</div>
              <ul className="text-[11px] text-gem-muted pl-4 m-0 leading-7 list-disc">
                <li>Meme coin launch locks</li>
                <li>Community trust building</li>
                <li>Deflationary tokenomics</li>
                <li>Liquidity commitment proofs</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {isSwapOpen && <SwapModal token={null} onClose={() => setIsSwapOpen(false)} />}
    </div>
  );
}
