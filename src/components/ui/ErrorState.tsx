import React from 'react';
import { Button } from './Button';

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
}) => {
  return (
    <div
      className={`bg-gem-red-dim/10 border-l-[3px] border-gem-red p-3 text-gem-red text-xs ${className}`}
    >
      <div className="flex items-start gap-2">
        <span className="font-bold flex-1">{message}</span>
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
      {providerStatus && (
        <div className="mt-1 text-gem-muted text-[10px]">
          Provider: {providerStatus}
        </div>
      )}
    </div>
  );
};
