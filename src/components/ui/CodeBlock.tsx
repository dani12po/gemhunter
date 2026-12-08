'use client';
/**
 * CodeBlock — token-themed code display with a copy button.
 * Mono font, horizontal scroll, no heavyweight highlighter (R8).
 */
import * as React from 'react';
import { CopyButton } from './CopyButton';

export interface CodeBlockProps {
  code: string;
  /** Accessible title for the copy button (e.g. "Copy cURL example"). */
  copyLabel?: string;
  className?: string;
}

export function CodeBlock({ code, copyLabel = 'Copy code', className: _className }: CodeBlockProps) {
  return (
    <div className="group relative">
      <pre className="overflow-x-auto rounded-md border border-gh-border-subtle bg-gh-card p-4 pr-14 font-mono text-xs leading-relaxed text-gh-muted">
        <code>{code}</code>
      </pre>
      <div className="absolute right-2 top-2">
        <CopyButton value={code} label={copyLabel} variant="ghost" size="sm" />
      </div>
    </div>
  );
}
