'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { HoverLift } from '@/components/motion/HoverLift';

const cardVariants = cva('rounded-lg text-gh-text', {
  variants: {
    variant: {
      default: 'bg-gh-card border border-gh-border-subtle',
      surface: 'bg-gh-surface border border-gh-border-subtle',
      interactive:
        'bg-gh-card border border-gh-border-subtle transition-colors duration-150 hover:bg-gh-card-hover hover:border-gh-border',
      overlay: 'bg-gh-surface border border-gh-border shadow-modal',
    },
  },
  defaultVariants: { variant: 'default' },
});

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {
  /** Wrap with HoverLift animation */
  hover?: boolean;
  /** Show top-edge border highlight */
  highlight?: boolean;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, hover = false, highlight = false, ...props }, ref) => {
    const inner = (
      <div
        ref={ref}
        className={cn(
          cardVariants({ variant }),
          highlight && 'border-top-highlight',
          className,
        )}
        {...props}
      />
    );

    if (hover) {
      return <HoverLift>{inner}</HoverLift>;
    }
    return inner;
  },
);
Card.displayName = 'Card';

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex items-center justify-between gap-3 border-b border-gh-border-subtle px-4 py-3', className)}
    {...props}
  />
));
CardHeader.displayName = 'CardHeader';

const CardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn('text-base font-semibold leading-6 text-gh-text', className)}
    {...props}
  />
));
CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn('text-sm text-gh-muted', className)} {...props} />
));
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('p-4', className)} {...props} />
));
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex items-center gap-3 border-t border-gh-border-subtle px-4 py-3', className)}
    {...props}
  />
));
CardFooter.displayName = 'CardFooter';

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };
