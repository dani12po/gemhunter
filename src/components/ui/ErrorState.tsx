import * as React from 'react';
import { Button } from './Button';
import { cn } from '@/lib/cn';

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  providerStatus?: string;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  message,
  onRetry,
  providerStatus,
  className = '',
}) => (
  <div
    role="alert"
    className={cn(
      'rounded-md border-l-4 border-negative bg-negative/10 p-3 text-xs text-gh-text',
      className,
    )}
  >
    <div className="flex items-start gap-2">
      <span className="flex-1 font-semibold">{message}</span>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
    {providerStatus && (
      <div className="mt-1 text-gh-muted">Provider: {providerStatus}</div>
    )}
  </div>
);
