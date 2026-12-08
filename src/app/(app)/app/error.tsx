'use client';

import { useEffect, useId } from 'react';
import { ErrorState } from '@/components/ui/ErrorState';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AppError({ error, reset }: ErrorPageProps) {
  const errorId = useId();

  useEffect(() => {
    // Log error for observability — not a full crash
    console.error('[AppError]', error.digest ?? errorId, error.message);
  }, [error, errorId]);

  return (
    <div className="flex items-center justify-center min-h-[60vh] p-6">
      <div className="max-w-md w-full text-center space-y-4">
        <ErrorState
          message={`Something went wrong: ${error.message}`}
          onRetry={reset}
        />
        <p className="text-gh-subtle text-xs">
          Error ID: <code className="font-mono">{error.digest ?? errorId}</code>
        </p>
      </div>
    </div>
  );
}
