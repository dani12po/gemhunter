'use client';

import * as React from 'react';
import { Copy, Check } from 'lucide-react';
import { cn } from '@/lib/cn';

function shortAddress(address: string, chars = 4): string {
  if (address.length <= chars * 2 + 3) return address;
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

export interface AddressChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  address: string;
  /** Characters to show on each end (default 4) */
  chars?: number;
  /** Show copy button (default true) */
  copyable?: boolean;
}

export const AddressChip = React.forwardRef<HTMLSpanElement, AddressChipProps>(
  ({ className, address, chars = 4, copyable = true, ...props }, ref) => {
    const [copied, setCopied] = React.useState(false);

    const handleCopy = async (e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(address);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // clipboard unavailable — silently ignore
      }
    };

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center gap-1 rounded-sm border border-gh-border-subtle bg-gh-raised px-2 py-0.5 font-mono text-xs text-gh-text',
          className,
        )}
        title={address}
        {...props}
      >
        {shortAddress(address, chars)}
        {copyable && (
          <button
            type="button"
            aria-label={copied ? 'Copied' : 'Copy address'}
            onClick={handleCopy}
            className={cn(
              'flex h-4 w-4 items-center justify-center rounded-sm transition-colors duration-150',
              'text-gh-subtle hover:text-gh-text focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
            )}
          >
            {copied ? (
              <Check size={11} aria-hidden="true" className="text-positive" />
            ) : (
              <Copy size={11} aria-hidden="true" />
            )}
          </button>
        )}
        {copied && (
          <span role="status" className="sr-only" aria-live="polite">
            Copied
          </span>
        )}
      </span>
    );
  },
);
AddressChip.displayName = 'AddressChip';
