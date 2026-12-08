import * as React from 'react';
import { INTEGRATION_STRIP } from '@/content/landing';

export function IntegrationStrip() {
  return (
    <section
      aria-label="Data providers"
      className="border-y border-gh-border-subtle"
      style={{ backgroundColor: 'var(--gh-surface)' }}
    >
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-4 flex flex-wrap items-center justify-center gap-3 text-sm text-gh-muted">
        <span className="text-gh-subtle text-xs uppercase tracking-wider font-medium mr-2">
          {INTEGRATION_STRIP.label}
        </span>
        {INTEGRATION_STRIP.items.map((item, i) => (
          <React.Fragment key={item.name}>
            {i > 0 && (
              <span className="text-gh-border" aria-hidden="true">
                ·
              </span>
            )}
            <span>
              <span className="text-gh-subtle text-xs">{item.role}:</span>{' '}
              <span className="font-medium text-gh-muted">{item.name}</span>
            </span>
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}
