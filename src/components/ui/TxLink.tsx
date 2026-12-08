'use client';

import * as React from 'react';
import { ExternalLink } from 'lucide-react';
import { explorerTxUrl } from '@/lib/explorer';
import type { SupportedNetwork } from '@/lib/network/defaults';
import { cn } from '@/lib/cn';

export interface TxLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  signature: string;
  network: SupportedNetwork;
  /** Characters to show on each end (default 4) */
  chars?: number;
}

function shortSig(sig: string, chars: number): string {
  if (sig.length <= chars * 2 + 3) return sig;
  return `${sig.slice(0, chars)}...${sig.slice(-chars)}`;
}

export const TxLink = React.forwardRef<HTMLAnchorElement, TxLinkProps>(
  ({ className, signature, network, chars = 4, children, ...props }, ref) => (
    <a
      ref={ref}
      href={explorerTxUrl(signature, network)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`View transaction ${signature} on Solana Explorer`}
      className={cn(
        'inline-flex items-center gap-1 font-mono text-xs text-info underline-offset-4 hover:underline',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        className,
      )}
      {...props}
    >
      {children ?? shortSig(signature, chars)}
      <ExternalLink size={11} aria-hidden="true" className="shrink-0" />
    </a>
  ),
);
TxLink.displayName = 'TxLink';
