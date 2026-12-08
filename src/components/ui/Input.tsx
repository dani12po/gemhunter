'use client';

import * as React from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  /** Accessible label id reference — set via aria-labelledby by the caller */
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid = false, leftIcon, rightSlot, ...props }, ref) => (
    <div className="relative flex w-full items-center">
      {leftIcon && (
        <span aria-hidden="true" className="pointer-events-none absolute left-3 text-gh-subtle">
          {leftIcon}
        </span>
      )}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          'h-10 w-full rounded-md border border-gh-border bg-gh-card px-3 text-sm text-gh-text',
          'placeholder:text-gh-subtle transition-colors duration-150',
          'hover:border-gh-muted focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
          'disabled:cursor-default disabled:opacity-40',
          invalid && 'border-negative focus-visible:outline-negative',
          leftIcon && 'pl-9',
          rightSlot && 'pr-11',
          className,
        )}
        {...props}
      />
      {rightSlot && <span className="absolute right-2 flex items-center">{rightSlot}</span>}
    </div>
  ),
);
Input.displayName = 'Input';

export { Input };
