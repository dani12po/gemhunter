'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="m-4 flex min-h-[400px] flex-col items-center justify-center rounded-lg border border-gh-border-subtle bg-gh-surface p-8 text-center">
            <AlertTriangle size={32} strokeWidth={1.75} className="mb-4 text-negative" aria-hidden />
            <h2 className="mb-2 text-xl font-bold text-gh-text">Something went wrong</h2>
            <p className="mb-6 max-w-md text-gh-muted">
              {this.state.error?.message ||
                'An unexpected error occurred while rendering this component.'}
            </p>
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
              className="rounded-md border border-gh-border bg-gh-raised px-6 py-2 text-sm font-semibold text-gh-text transition-colors hover:bg-gh-card-hover"
            >
              Try again
            </button>
          </div>
        )
      );
    }

    return this.props.children;
  }
}
