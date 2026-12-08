import * as React from 'react';
import { cn } from '@/lib/cn';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'line' | 'circle' | 'rect';
  /** Inline width override — prefer Tailwind className (e.g. "w-32") when possible */
  width?: string;
  /** Inline height override — prefer Tailwind className (e.g. "h-10") when possible */
  height?: string;
}

export const Skeleton = React.forwardRef<HTMLDivElement, SkeletonProps>(
  ({ variant = 'line', className, width, height, style, ...props }, ref) => (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn(
        'animate-pulse bg-gh-raised',
        variant === 'line'   && 'h-4 w-full rounded',
        variant === 'circle' && 'rounded-full',
        variant === 'rect'   && 'rounded-md',
        className,
      )}
      style={{ ...(width ? { width } : {}), ...(height ? { height } : {}), ...style }}
      {...props}
    />
  ),
);
Skeleton.displayName = 'Skeleton';
