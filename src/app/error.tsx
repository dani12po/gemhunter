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
      <body
        style={{
          margin: 0,
          background: '#1a1a1a',
          color: '#e8e8e8',
          fontFamily: 'system-ui, sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
        }}
      >
        <div style={{ textAlign: 'center', padding: '0 24px', maxWidth: 480 }}>
          <h1 style={{ fontSize: 32, fontWeight: 700, color: '#d9534f', margin: '0 0 12px' }}>
            Something went wrong
          </h1>
          <p style={{ color: '#aaaaaa', marginBottom: 8 }}>{error.message}</p>
          {error.digest && (
            <p style={{ color: '#777', fontSize: 12, marginBottom: 24 }}>
              Error ID: <code>{error.digest}</code>
            </p>
          )}
          <button
            onClick={reset}
            style={{
              background: '#f5a623',
              color: '#1a1a1a',
              padding: '10px 24px',
              borderRadius: 8,
              border: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
