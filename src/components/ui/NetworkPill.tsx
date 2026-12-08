'use client';

import * as React from 'react';
import { cn } from '@/lib/cn';

type Network = 'mainnet-beta' | 'devnet' | 'testnet' | string;

const DOT_VARIANT: Record<string, string> = {
  'mainnet-beta': 'bg-positive',
  devnet: 'bg-info',
  testnet: 'bg-accent',
};

const LABEL_MAP: Record<string, string> = {
  'mainnet-beta': 'Mainnet',
  devnet: 'Devnet',
  testnet: 'Testnet',
};

export interface NetworkPillProps extends React.HTMLAttributes<HTMLSpanElement> {
  network: Network;
}

export const NetworkPill: React.FC<NetworkPillProps> = ({ network, className, ...props }) => {
  const dotClass = DOT_VARIANT[network] ?? 'bg-gh-muted';
  const label = LABEL_MAP[network] ?? 'Unknown';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-gh-border-subtle bg-gh-raised px-2 py-0.5 text-xs font-medium text-gh-muted',
        className,
      )}
      {...props}
    >
      <span aria-hidden="true" className={cn('inline-block h-1.5 w-1.5 rounded-full', dotClass)} />
      {label}
    </span>
  );
};
