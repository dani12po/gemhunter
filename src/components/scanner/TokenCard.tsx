'use client';

import React, { useState } from 'react';
import type { TokenData } from '../../lib/types';
import { formatAngka, formatHarga, formatUmur, fmtNum } from '../../lib/format';
import { classifyNarrative } from '../../lib/narrative';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { SCANNER_CONTENT as T } from '../../content/scanner';

interface TokenCardProps {
  token: TokenData;
  onSwap: (token: TokenData) => void;
  onToggleWatch?: (address: string) => void;
  watched?: boolean;
}

export const TokenCard: React.FC<TokenCardProps> = ({ token, onSwap, onToggleWatch, watched = false }) => {
  const [copied, setCopied] = useState(false);
  const [showRisk, setShowRisk] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(token.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenDex = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.open(
      `https://dexscreener.com/solana/${token.address}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  // Use classifyNarrative — word-boundary safe (GH-F03 fix)
  const narrative = classifyNarrative({ name: token.nama, symbol: token.simbol });

  // Score badge variant
  const scoreVariant: 'positive' | 'info' | 'negative' =
    token.skor >= 70 ? 'positive' : token.skor >= 50 ? 'info' : 'negative';

  // Risk badge variant
  const riskVariant: 'negative' | 'warning' | 'positive' =
    token.risk?.score === 'HIGH'
      ? 'negative'
      : token.risk?.score === 'MEDIUM'
        ? 'warning'
        : 'positive';

  // Top border color based on score (using CSS variables to avoid hex)
  const borderTopClass =
    token.skor >= 70
      ? 'border-t-2 border-t-accent'
      : token.skor >= 50
        ? 'border-t-2 border-t-info'
        : 'border-t-2 border-t-gh-border';

  return (
    <div className={`bg-gh-card border border-gh-border rounded-lg overflow-hidden ${borderTopClass}`}>
      {/* Card header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          {token.imageUrl && (
            <img
              src={token.imageUrl}
              alt={token.nama}
              className="h-7 w-7 shrink-0 rounded-full border border-gh-border object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          )}
          <div className="min-w-0">
            <span className="font-semibold text-gh-text text-[13px] block truncate">{token.nama}</span>
            <span className="text-gh-muted text-[11px]">{token.simbol}</span>
          </div>
          {token.isBoosted && (
            <Badge variant="warning" size="sm">BOOST</Badge>
          )}
          {/* Narrative badge — neutral (R5: no hex color per narrative) */}
          {narrative.id !== 'uncategorized' && (
            <Badge variant="info" size="sm">{narrative.label}</Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Badge variant={scoreVariant} size="sm">
            {token.skor}
          </Badge>
          {onToggleWatch && (
            <button
              onClick={() => onToggleWatch(token.address)}
              className={`text-sm px-1.5 py-0.5 rounded border transition-colors ${
                watched
                  ? 'text-accent border-accent bg-accent/10'
                  : 'text-gh-subtle border-gh-border hover:text-accent'
              }`}
              aria-label={watched ? T.actionUnwatch : T.actionWatch}
              title={watched ? T.actionUnwatch : T.actionWatch}
            >
              ★
            </button>
          )}
          <Button
            onClick={() => onSwap(token)}
            variant="primary"
            size="sm"
            aria-label={`${T.actionSwap} ${token.simbol}`}
          >
            {T.actionSwap}
          </Button>
        </div>
      </div>

      {/* Risk Badge */}
      {token.risk && (
        <button
          onClick={() => setShowRisk(!showRisk)}
          className={`w-full px-3 py-1 border-t border-gh-border-subtle flex justify-between items-center cursor-pointer text-left ${
            token.risk.score === 'HIGH'
              ? 'bg-negative/10'
              : token.risk.score === 'MEDIUM'
                ? 'bg-accent/10'
                : 'bg-positive/10'
          }`}
          aria-expanded={showRisk}
        >
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                token.risk.score === 'HIGH'
                  ? 'bg-negative'
                  : token.risk.score === 'MEDIUM'
                    ? 'bg-accent'
                    : 'bg-positive'
              }`}
            />
            <Badge variant={riskVariant} size="sm">
              {token.risk.score === 'HIGH'
                ? T.riskHigh
                : token.risk.score === 'MEDIUM'
                  ? T.riskMedium
                  : T.riskLow}
            </Badge>
            {/* Liquidity lock unknown flag (GH-F07) */}
            <span className="text-gh-subtle text-[10px]">{T.detailLiqLockUnknown}</span>
          </div>
          <span className="text-[10px] text-gh-subtle">{showRisk ? '▲' : '▼'}</span>
        </button>
      )}

      {/* Risk Details */}
      {showRisk && token.risk && (
        <div className="px-3 py-2 bg-gh-bg border-t border-gh-border-subtle text-[11px] flex flex-col gap-0.5">
          {token.risk.flags.map((flag, i) => (
            <div
              key={i}
              className={`${
                flag.startsWith('[OK]')
                  ? 'text-positive'
                  : flag.startsWith('[?]')
                    ? 'text-gh-muted'
                    : 'text-negative'
              }`}
            >
              {flag}
            </div>
          ))}
        </div>
      )}

      {/* Data grid */}
      <div className="grid grid-cols-3 border-t border-gh-border-subtle">
        {[
          { label: T.colPrice, value: `$${formatHarga(token.harga)}` },
          {
            label: T.col1h,
            value: `${token.priceChange1h >= 0 ? '+' : ''}${token.priceChange1h.toFixed(2)}%`,
            className: token.priceChange1h >= 0 ? 'text-positive' : 'text-negative',
          },
          { label: T.colLiquidity, value: `$${formatAngka(token.liquidity)}` },
          { label: T.colVol24h, value: `$${formatAngka(token.volume24h)}` },
          {
            label: T.colAge,
            value: token.ageHours > 0 ? formatUmur(token.ageHours) : T.detailAgeUnknown,
            className: token.ageHours <= 0 ? 'text-gh-subtle' : undefined,
          },
          { label: 'Buy/Sell', value: `${fmtNum(token.buys24h)}/${fmtNum(token.sells24h)}` },
        ].map(({ label, value, className }) => (
          <div key={label} className="px-2.5 py-1.5 border-r border-gh-border-subtle last:border-r-0">
            <div className="text-gh-subtle text-[10px] uppercase tracking-wider mb-0.5">
              {label}
            </div>
            <div className={`font-mono text-[12px] font-bold tabular-nums ${className ?? 'text-gh-text'}`}>
              {value}
            </div>
          </div>
        ))}
      </div>

      {/* MCap (shown as unknown when 0) */}
      <div className="px-2.5 py-1 border-t border-gh-border-subtle flex items-center justify-between">
        <span className="text-gh-subtle text-[10px] uppercase tracking-wider">MCap</span>
        <span className={`font-mono text-[12px] tabular-nums ${token.marketCap > 0 ? 'text-gh-text' : 'text-gh-subtle'}`}>
          {token.marketCap > 0 ? `$${formatAngka(token.marketCap)}` : T.detailMcapUnknown}
        </span>
      </div>

      {/* Address + links */}
      <div className="flex items-center justify-between px-2.5 py-1.5 bg-gh-surface border-t border-gh-border-subtle">
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="text-gh-subtle font-mono text-[10px] bg-transparent border-none cursor-pointer p-0 hover:text-gh-text transition-colors"
          >
            {copied ? T.actionCopied : `${token.address.slice(0, 6)}…${token.address.slice(-4)}`}
          </button>
          <button
            onClick={handleOpenDex}
            className="text-[10px] font-semibold px-2 py-0.5 rounded cursor-pointer transition-colors bg-gh-raised border border-gh-border text-gh-muted hover:text-accent hover:border-accent"
          >
            DexScreener
          </button>
          <a
            href={`/app/ai-research?mint=${encodeURIComponent(token.address)}`}
            className="text-[10px] font-semibold px-2 py-0.5 rounded transition-colors bg-gh-raised border border-gh-border text-gh-muted hover:text-accent hover:border-accent"
            aria-label={`Open AI research for ${token.simbol}`}
          >
            AI
          </a>
          <a
            href={`/app/token/${encodeURIComponent(token.address)}`}
            className="text-[10px] font-semibold px-2 py-0.5 rounded transition-colors bg-gh-raised border border-gh-border text-gh-muted hover:text-info hover:border-info"
            aria-label={`View token detail for ${token.simbol}`}
          >
            Detail
          </a>
        </div>
        <div className="flex gap-1.5">
          {token.website && (
            <a href={token.website} target="_blank" rel="noopener noreferrer" className="text-gh-subtle text-[10px] hover:text-accent transition-colors">
              WEB
            </a>
          )}
          {token.twitter && (
            <a href={token.twitter} target="_blank" rel="noopener noreferrer" className="text-gh-subtle text-[10px] hover:text-accent transition-colors">
              TWT
            </a>
          )}
          {token.telegram && (
            <a href={token.telegram} target="_blank" rel="noopener noreferrer" className="text-gh-subtle text-[10px] hover:text-accent transition-colors">
              TG
            </a>
          )}
        </div>
      </div>

      {/* Red flags */}
      {token.redFlags && token.redFlags.length > 0 && (
        <div className="bg-negative/10 border-t border-negative/30 px-2.5 py-1 text-negative text-[10px]">
          {token.redFlags.join(' · ')}
        </div>
      )}
    </div>
  );
};
