'use client';

import * as React from 'react';
import { cn } from '@/lib/cn';

export interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Rendered to the right of the title block */
  actions?: React.ReactNode;
  className?: string;
  id?: string;
}

export const PageHeader = React.forwardRef<HTMLDivElement, PageHeaderProps>(
  ({ className, title, subtitle, actions, id, ...rest }, ref) => (
    <div
      ref={ref}
      id={id}
      className={cn('flex flex-wrap items-start justify-between gap-3 py-4', className)}
    >
      <div className="min-w-0 flex-1">
        <h1 className="text-lg font-semibold leading-tight text-gh-text">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-gh-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  ),
);
PageHeader.displayName = 'PageHeader';
