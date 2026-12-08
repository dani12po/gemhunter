'use client';

import React, { useState } from 'react';
import type { TokenData } from '../../lib/types';
import { formatAngka, formatHarga, formatUmur, fmtNum } from '../../lib/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface TokenCardProps {
  token: TokenData;
  onSwap: (token: TokenData) => void;
}

export const TokenCard: React.FC<TokenCardProps> = ({ token, onSwap }) => {
  const [copied, setCopied] = useState(false);
  const [showRisk, setShowRisk] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(token.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenPumpFun = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.open(`https://pump.fun/coin/${token.address}`, '_blank', 'noopener,noreferrer');
  };

  const getNarrativeBadge = (): { label: string; color: string } => {
    const name = token.nama?.toLowerCase() || '';
    const symbol = token.simbol?.toLowerCase() || '';
    if (name.includes('ai') || name.includes('agent') || symbol.includes('ai'))
      return { label: 'AI', color: '#9b59b6' };
    if (
      name.includes('cat') ||
      name.includes('dog') ||
      name.includes('pepe') ||
      name.includes('meme') ||
      name.includes('frog')
    )
      return { label: 'Meme', color: '#f39c12' };
    if (name.includes('depin') || name.includes('network') || name.includes('node'))
      return { label: 'DePIN', color: '#3498db' };
    if (name.includes('real') || name.includes('asset') || symbol.includes('rwa'))
      return { label: 'RWA', color: '#27ae60' };
    if (name.includes('game') || name.includes('play') || name.includes('p2e'))
      return { label: 'Game', color: '#e74c3c' };
    if (name.includes('defi') || name.includes('swap') || name.includes('yield'))
      return { label: 'DeFi', color: '#1abc9c' };
    if (name.includes('social') || name.includes('friend'))
      return { label: 'Social', color: '#e67e22' };
    if (name.includes('launch') || name.includes('presale'))
      return { label: 'Launch', color: '#8e44ad' };
    return { label: 'New', color: '#888' };
  };

  const narrativeBadge = getNarrativeBadge();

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

  // Border top color based on score
  const borderTopColor = token.skor >= 70 ? '#f5a623' : token.skor >= 50 ? '#5b9bd5' : '#555';

  return (
    <div
      className="bg-gem-card border border-gem-border"
      style={{ borderTop: `2px solid ${borderTopColor}` }}
    >
      {/* Card header */}
      <div className="token-card-header">
        <div className="token-card-left">
          {token.imageUrl && (
            <img
              src={token.imageUrl}
              alt={token.nama}
              className="border border-gem-border"
              style={{ width: 28, height: 28 }}
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          )}
          <div>
            <span className="font-bold text-gem-text text-[13px]">{token.nama}</span>
            <span className="text-gem-subtle text-[11px] ml-1.5">{token.simbol}</span>
          </div>
          {token.isBoosted && (
            <span
              className="text-gem-amber text-[9px] font-bold px-1 py-0.5"
              style={{ background: '#4a3000', border: '1px solid #f5a623' }}
            >
              BOOSTED
            </span>
          )}
          {/* Narrative badge */}
          <span
            className="text-[9px] font-bold px-2 py-0.5 rounded-xl"
            style={{
              background: `${narrativeBadge.color}22`,
              border: `1px solid ${narrativeBadge.color}`,
              color: narrativeBadge.color,
            }}
          >
            {narrativeBadge.label}
          </span>
        </div>
        <div className="token-card-right">
          <Badge variant={scoreVariant} size="sm">
            SCORE {token.skor}
          </Badge>
          <Button
            onClick={() => onSwap(token)}
            variant="primary"
            size="sm"
            aria-label={`Swap ${token.simbol}`}
          >
            SWAP
          </Button>
        </div>
      </div>

      {/* Risk Badge */}
      {token.risk && (
        <div
          onClick={() => setShowRisk(!showRisk)}
          className={`px-3 py-1 border-b border-gem-border-subtle flex justify-between items-center cursor-pointer
            ${
              token.risk.score === 'HIGH'
                ? 'bg-gem-red/10'
                : token.risk.score === 'MEDIUM'
                  ? 'bg-gem-amber/10'
                  : 'bg-gem-green/10'
            }`}
        >
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full
                ${
                  token.risk.score === 'HIGH'
                    ? 'bg-red-500'
                    : token.risk.score === 'MEDIUM'
                      ? 'bg-yellow-400'
                      : 'bg-green-400'
                }`}
            />
            <Badge variant={riskVariant} size="sm">
              {token.risk.score} RISK
            </Badge>
          </div>
          <span className="text-[10px] text-gem-subtle">{showRisk ? '▲ Hide' : '▼ Details'}</span>
        </div>
      )}

      {/* Risk Details */}
      {showRisk && token.risk && (
        <div className="px-3 py-2 bg-gem-bg border-b border-gem-border-subtle text-[10px] flex flex-col gap-1">
          {token.risk.flags.map((flag, i) => (
            <div
              key={i}
              className={`flex items-center gap-1 ${flag.startsWith('[OK]') ? 'text-green-400' : 'text-red-400'}`}
            >
              {flag}
            </div>
          ))}
        </div>
      )}

      {/* Data grid */}
      <div
        className="border-b border-gem-border-subtle"
        style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 0 }}
      >
        {[
          { label: 'Price', value: `$${formatHarga(token.harga)}` },
          {
            label: '1h Change',
            value: `${token.priceChange1h >= 0 ? '▲' : '▼'} ${Math.abs(token.priceChange1h).toFixed(2)}%`,
            color: token.priceChange1h >= 0 ? '#5cb85c' : '#d9534f',
          },
          { label: 'Liquidity', value: `$${formatAngka(token.liquidity)}` },
          { label: 'Volume 24h', value: `$${formatAngka(token.volume24h)}` },
          { label: 'Age', value: formatUmur(token.ageHours) },
          { label: 'Buy/Sell', value: `${fmtNum(token.buys24h)}/${fmtNum(token.sells24h)}` },
        ].map(({ label, value, color }) => (
          <div key={label} className="px-2.5 py-1.5 border-r border-gem-border-subtle">
            <div className="text-gem-subtle text-[10px] uppercase tracking-wider mb-0.5">
              {label}
            </div>
            <div
              className="font-mono text-[12px] font-bold tabular-nums"
              style={{ color: color || '#e8e8e8' }}
            >
              {value}
            </div>
          </div>
        ))}
      </div>

      {/* Address + links */}
      <div className="flex items-center justify-between px-2.5 py-1.5 bg-gem-surface">
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="text-gem-subtle font-mono text-[10px] bg-transparent border-none cursor-pointer p-0 hover:text-gem-text"
          >
            {copied ? 'COPIED' : `${token.address.slice(0, 8)}...${token.address.slice(-6)}`}
          </button>
          {/* Pump.fun button */}
          <button
            onClick={handleOpenPumpFun}
            className="text-[10px] font-bold px-2 py-0.5 rounded cursor-pointer transition-colors duration-200"
            style={{
              background: '#2a1a0a',
              border: '1px solid #f5a623',
              color: '#f5a623',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#f5a623';
              e.currentTarget.style.color = '#1a1a1a';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#2a1a0a';
              e.currentTarget.style.color = '#f5a623';
            }}
          >
            Pump.fun
          </button>
        </div>
        <div className="flex gap-1.5">
          {token.website && (
            <a
              href={token.website}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gem-subtle text-[10px] hover:text-gem-amber"
            >
              WEB
            </a>
          )}
          {token.twitter && (
            <a
              href={token.twitter}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gem-subtle text-[10px] hover:text-gem-amber"
            >
              TWT
            </a>
          )}
          {token.telegram && (
            <a
              href={token.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gem-subtle text-[10px] hover:text-gem-amber"
            >
              TG
            </a>
          )}
        </div>
      </div>

      {/* Red flags */}
      {token.redFlags.length > 0 && (
        <div className="bg-gem-red/10 border-t border-gem-red/30 px-2.5 py-1 text-gem-red text-[10px]">
          {token.redFlags.join(' • ')}
        </div>
      )}
    </div>
  );
};
