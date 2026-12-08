'use client';
/**
 * CopyButton — copies a value to the clipboard with a temporary "Copied" state.
 */
import * as React from 'react';
import { Copy, Check } from 'lucide-react';
import { Button } from './Button';

export interface CopyButtonProps {
  value: string | (() => string);
  label?: string;
  copiedLabel?: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md';
  className?: string;
}

export const CopyButton = React.forwardRef<HTMLButtonElement, CopyButtonProps>(
  (
    { value, label = 'Copy', copiedLabel = 'Copied', variant = 'secondary', size = 'sm', className },
    ref,
  ) => {
    const [copied, setCopied] = React.useState(false);

    const onClick = async () => {
      const text = typeof value === 'function' ? value() : value;
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // clipboard unavailable — ignore silently
      }
    };

    return (
      <Button
        ref={ref}
        type="button"
        variant={variant}
        size={size}
        onClick={onClick}
        aria-label={copied ? copiedLabel : label}
        className={className}
      >
        {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
        {copied ? copiedLabel : label}
      </Button>
    );
  },
);
CopyButton.displayName = 'CopyButton';
