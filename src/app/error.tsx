'use client';

import { useEffect } from 'react';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function RootError({ error, reset }: ErrorProps) {
  useEffect(() => {
    console.error('[RootError]', error.digest, error.message);
  }, [error]);

  return (
    <html lang="en">
      <body className="m-0 flex min-h-screen items-center justify-center bg-gh-bg text-gh-text">
        <div className="max-w-md px-6 text-center">
          <h1 className="mb-3 text-3xl font-bold text-negative">Something went wrong</h1>
          <p className="mb-2 text-gh-muted">{error.message}</p>
          {error.digest && (
            <p className="mb-6 text-xs text-gh-subtle">
              Error ID: <code>{error.digest}</code>
            </p>
          )}
          <button
            onClick={reset}
            className="cursor-pointer rounded-md border border-accent-dim bg-accent px-6 py-2.5 text-sm font-semibold text-gh-bg hover:bg-accent-dim"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
