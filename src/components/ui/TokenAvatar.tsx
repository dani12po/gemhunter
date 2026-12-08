'use client';

import * as React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/cn';

export interface TokenAvatarProps {
  src?: string | null;
  symbol: string;
  size?: number;
  className?: string;
}

function getInitials(symbol: string): string {
  return symbol.replace(/[^A-Z0-9]/gi, '').slice(0, 2).toUpperCase() || '??';
}

export const TokenAvatar: React.FC<TokenAvatarProps> = ({
  src,
  symbol,
  size = 32,
  className,
}) => {
  const [imgError, setImgError] = React.useState(false);
  const showFallback = !src || imgError;

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gh-raised',
        className,
      )}
      style={{ width: size, height: size }}
      aria-label={symbol}
    >
      {!showFallback && (
        <Image
          src={src!}
          alt={symbol}
          fill
          sizes={`${size}px`}
          className="object-cover"
          onError={() => setImgError(true)}
          placeholder="blur"
          blurDataURL="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
        />
      )}
      {showFallback && (
        <span
          aria-hidden="true"
          className="select-none font-semibold text-gh-muted"
          style={{ fontSize: Math.max(8, Math.round(size * 0.35)) }}
        >
          {getInitials(symbol)}
        </span>
      )}
    </span>
  );
};
