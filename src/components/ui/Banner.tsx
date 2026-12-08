'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Info, AlertTriangle, XCircle, CheckCircle2, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

const bannerVariants = cva(
  'relative flex items-start gap-3 rounded-md border px-4 py-3 text-sm',
  {
    variants: {
      variant: {
        info:    'border-info/30 bg-info/12 text-gh-text',
        warning: 'border-accent/30 bg-accent/12 text-gh-text',
        error:   'border-negative/30 bg-negative/12 text-gh-text',
        success: 'border-positive/30 bg-positive/12 text-gh-text',
      },
    },
    defaultVariants: { variant: 'info' },
  },
);

const ICON: Record<string, LucideIcon> = {
  info:    Info,
  warning: AlertTriangle,
  error:   XCircle,
  success: CheckCircle2,
};

const ICON_COLOR: Record<string, string> = {
  info:    'text-info',
  warning: 'text-accent',
  error:   'text-negative',
  success: 'text-positive',
};

export interface BannerProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof bannerVariants> {
  /** If true, show a close button */
  dismissible?: boolean;
  onDismiss?: () => void;
}

export const Banner = React.forwardRef<HTMLDivElement, BannerProps>(
  ({ className, variant = 'info', dismissible = false, onDismiss, children, ...props }, ref) => {
    const Icon = ICON[variant ?? 'info'];
    const iconColor = ICON_COLOR[variant ?? 'info'];

    return (
      <div
        ref={ref}
        role="alert"
        aria-live="polite"
        className={cn(bannerVariants({ variant }), className)}
        {...props}
      >
        <Icon size={16} aria-hidden className={cn('mt-0.5 shrink-0', iconColor)} />
        <div className="flex-1">{children}</div>
        {dismissible && (
          <button
            type="button"
            aria-label="Dismiss"
            onClick={onDismiss}
            className={cn(
              'flex h-6 w-6 shrink-0 items-center justify-center rounded-sm transition-colors duration-150',
              'text-gh-muted hover:text-gh-text focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
            )}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    );
  },
);
Banner.displayName = 'Banner';
