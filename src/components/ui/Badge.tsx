'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

/**
 * Status badge (DESIGN_SPEC §6). Tint 12% surface + 30% border.
 * Negative text uses the lightened tint (§2.2 — raw `--gh-red` on card is 3.9:1).
 */
const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-sm border font-medium leading-none',
  {
    variants: {
      variant: {
        neutral: 'border-gh-border bg-raised text-gh-muted',
        info: 'border-info/30 bg-info/12 text-info',
        positive: 'border-positive/30 bg-positive/12 text-positive',
        negative: 'border-negative/30 bg-negative/12 text-danger-bright',
        warning: 'border-accent/30 bg-accent/12 text-accent',
        accent: 'border-accent/30 bg-accent/12 text-accent',
        /** pulse — for 'live' status indicators */
        pulse: 'border-positive/30 bg-positive/12 text-positive',
      },
      size: {
        sm: 'px-1.5 py-0.5 text-xs',
        md: 'px-2 py-1 text-xs',
      },
    },
    defaultVariants: { variant: 'neutral', size: 'sm' },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  /** Optional leading status dot */
  dot?: boolean;
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant, size, dot = false, children, ...props }, ref) => (
    <span ref={ref} className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {dot && (
        <span
          aria-hidden="true"
          className={cn(
            'inline-block h-1.5 w-1.5 rounded-full bg-current',
            variant === 'pulse' && 'animate-pulse-dot',
          )}
        />
      )}
      {children}
    </span>
  ),
);
Badge.displayName = 'Badge';

export { Badge, badgeVariants };
