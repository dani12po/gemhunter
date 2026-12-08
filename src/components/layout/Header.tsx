'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';
import { useWalletNetwork } from '../../hooks/useWalletNetwork';

const WalletMultiButtonDynamic = dynamic(
  async () => (await import('@solana/wallet-adapter-react-ui')).WalletMultiButton,
  { ssr: false },
);

interface HeaderProps {
  scanMode?: 'latest' | 'boosted' | 'both';
  onScanModeChange?: (mode: 'latest' | 'boosted' | 'both') => void;
  preset?: string;
  onPresetChange?: (preset: string) => void;
  onSwapOpen: () => void;
}

const presets = ['gem', 'safe', 'degen', 'narrative', 'custom'];

export const Header: React.FC<HeaderProps> = ({
  scanMode,
  onScanModeChange,
  preset,
  onPresetChange,
  onSwapOpen,
}) => {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isScanner = pathname === '/' || pathname === '/dashboard/scanner';

  const { network, label } = useWalletNetwork();

  const netColor =
    network === 'mainnet-beta' ? '#5cb85c' : network === 'devnet' ? '#5b9bd5' : '#f5a623';
  const netBg =
    network === 'mainnet-beta' ? '#1a2a0a' : network === 'devnet' ? '#1a1a2a' : '#2a1a0a';

  return (
    <header className="bg-gem-surface border-b-2 border-gem-amber fixed top-0 left-0 right-0 z-50">
      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 12px' }}>
        {/* ── Top bar (44px) ── */}
        <div className="flex items-center gap-2" style={{ height: 44 }}>
          {/* Logo */}
          <Link href="/" className="flex items-center gap-1.5 no-underline flex-shrink-0">
            <span className="text-gem-amber text-base font-bold leading-none">●</span>
            <span
              className="text-gem-text text-sm font-bold"
              style={{ fontFamily: 'Trebuchet MS, Verdana, sans-serif', whiteSpace: 'nowrap' }}
            >
              Gem Hunter
            </span>
            <span className="bg-gem-card-hover border border-gem-border text-gem-muted text-[9px] px-1">
              BETA
            </span>
          </Link>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Right side */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* Network badge */}
            {mounted && label && (
              <span
                className="text-[9px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap"
                style={{ background: netBg, border: `1px solid ${netColor}`, color: netColor }}
              >
                {label}
              </span>
            )}
            {/* Wallet button */}
            {mounted && <WalletMultiButtonDynamic className="btn-classic" />}
          </div>
        </div>

        {/* ── Scanner controls bar ── */}
        {isScanner && (
          <div className="flex items-center gap-2 py-1 border-t border-gem-border-subtle flex-wrap">
            {/* Mode select */}
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <label className="text-gem-muted text-[11px]">Mode:</label>
              <select
                value={scanMode}
                onChange={(e) =>
                  onScanModeChange?.(e.target.value as 'latest' | 'boosted' | 'both')
                }
                style={{
                  background: '#2e2e2e',
                  border: '1px solid #555',
                  color: '#e8e8e8',
                  padding: '3px 6px',
                  fontSize: 11,
                  cursor: 'pointer',
                  borderRadius: 3,
                }}
              >
                <option value="latest">Latest</option>
                <option value="boosted">Boosted</option>
                <option value="both">Both</option>
              </select>
            </div>

            {/* Preset buttons */}
            <div className="flex gap-0.5 flex-wrap">
              {presets.map((p) => (
                <button
                  key={p}
                  onClick={() => onPresetChange?.(p)}
                  className={preset === p ? 'btn-classic btn-accent' : 'btn-classic'}
                  style={{ fontSize: 10, padding: '3px 8px' }}
                >
                  {p === 'gem' && 'Gem'}
                  {p === 'safe' && 'Safe'}
                  {p === 'degen' && 'Degen'}
                  {p === 'narrative' && 'Narrative'}
                  {p === 'custom' && 'Custom'}
                </button>
              ))}
            </div>

            {/* Quick Swap */}
            <button
              onClick={onSwapOpen}
              className="btn-classic btn-accent"
              style={{ fontSize: 11, marginLeft: 'auto', flexShrink: 0 }}
            >
              Quick Swap
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
