import * as React from 'react';
import { cn } from '@/lib/cn';

interface EmptyStateProps {
  /** Optional Lucide icon element (not an emoji) */
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className = '',
}) => (
  <div
    className={cn(
      'flex flex-col items-center justify-center rounded-md bg-gh-surface px-6 py-16 text-center',
      className,
    )}
  >
    {icon && (
      <span aria-hidden="true" className="mb-4 text-gh-subtle">
        {icon}
      </span>
    )}
    <h3 className="text-base font-semibold text-gh-text">{title}</h3>
    {description && <p className="mt-1 max-w-xs text-sm text-gh-muted">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
