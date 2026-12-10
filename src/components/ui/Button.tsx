'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * The single button of the design system (DESIGN_SPEC §6).
 * Primary: amber surface, `--gh-bg` text (AA 8.59:1 — never white, §2.3).
 * Success: green surface, `--gh-bg` text (6.9:1; white fails on green).
 * Destructive: red-dim surface, white text (6.34:1, allowed per §2.3).
 */
const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-40 active:scale-[0.97] transition-transform',
  {
    variants: {
      variant: {
        primary:
          'bg-accent text-gh-bg hover:bg-accent-dim active:bg-accent-dim border border-accent-dim',
        secondary:
          'bg-raised text-gh-text border border-gh-border hover:bg-gh-card-hover active:bg-gh-card-hover',
        outline:
          'bg-transparent text-gh-text border border-gh-border hover:bg-gh-card-hover hover:border-gh-muted',
        ghost:
          'bg-transparent text-gh-muted border border-transparent hover:bg-gh-card-hover hover:text-gh-text active:bg-gh-card-hover',
        destructive: 'bg-gh-negative-dim text-white border border-gh-negative-dim hover:bg-negative',
        success:
          'bg-positive text-gh-bg border border-gh-positive-dim hover:bg-gh-positive-dim active:bg-gh-positive-dim',
        link: 'bg-transparent text-accent underline-offset-4 hover:underline border-none p-0 h-auto',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-10 px-4 text-sm',
        lg: 'h-12 px-6 text-base',
        icon: 'h-10 w-10 p-0',
        'icon-sm': 'h-8 w-8 p-0',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  /** Left icon */
  leftIcon?: React.ReactNode;
  /** Right icon */
  rightIcon?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      leftIcon,
      rightIcon,
      disabled,
      children,
      ...props
    },
    ref,
  ) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={asChild ? undefined : disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading && <Loader2 aria-hidden="true" size={16} className="animate-spin" />}
        {!loading && leftIcon}
        {children}
        {!loading && rightIcon}
      </Comp>
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
