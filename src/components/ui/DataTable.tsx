'use client';

import * as React from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { Skeleton } from './Skeleton';
import { cn } from '@/lib/cn';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
  sortable?: boolean;
}

type SortDir = 'asc' | 'desc' | null;

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  emptyState?: React.ReactNode;
  loading?: boolean;
  /** compact = tighter row padding */
  density?: 'compact' | 'normal';
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  emptyState,
  loading = false,
  density = 'normal',
  className = '',
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = React.useState<string | null>(null);
  const [sortDir, setSortDir] = React.useState<SortDir>(null);

  const handleSort = (key: string) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
      setSortDir(null);
    }
  };

  const sorted = React.useMemo(() => {
    if (!sortKey || !sortDir) return data;
    return [...data].sort((a, b) => {
      const av = (a as Record<string, unknown>)[sortKey];
      const bv = (b as Record<string, unknown>)[sortKey];
      if (av === bv) return 0;
      const gt = av! > bv! ? 1 : -1;
      return sortDir === 'asc' ? gt : -gt;
    });
  }, [data, sortKey, sortDir]);

  const rowPy = density === 'compact' ? 'py-1' : 'py-2';

  return (
    <>
      {/* Desktop table */}
      <div className={cn('hidden overflow-x-auto md:block', className)}>
        <table className="min-w-full text-sm text-gh-text">
          <thead className="sticky top-0 z-raised bg-gh-surface">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    'border-b border-gh-border-subtle px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-wider text-gh-subtle',
                    col.sortable && 'cursor-pointer select-none hover:text-gh-text',
                    col.className,
                  )}
                  onClick={col.sortable ? () => handleSort(col.key) : undefined}
                  aria-sort={
                    sortKey === col.key
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                >
                  <span className="inline-flex items-center gap-1">
                    {col.header}
                    {col.sortable && (
                      <span aria-hidden="true" className="ml-0.5 inline-flex flex-col text-gh-subtle">
                        <ChevronUp
                          size={9}
                          className={cn(
                            '-mb-1 transition-colors',
                            sortKey === col.key && sortDir === 'asc' ? 'text-accent' : '',
                          )}
                        />
                        <ChevronDown
                          size={9}
                          className={cn(
                            'transition-colors',
                            sortKey === col.key && sortDir === 'desc' ? 'text-accent' : '',
                          )}
                        />
                      </span>
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-gh-border-subtle">
                  {columns.map((col) => (
                    <td key={col.key} className={cn('px-3', rowPy)}>
                      <Skeleton variant="line" className="h-3" />
                    </td>
                  ))}
                </tr>
              ))
            ) : sorted.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-3 py-4">
                  {emptyState ?? (
                    <div className="py-8 text-center text-xs text-gh-subtle">No data</div>
                  )}
                </td>
              </tr>
            ) : (
              sorted.map((row) => (
                <tr
                  key={keyExtractor(row)}
                  tabIndex={0}
                  className={cn(
                    'border-b border-gh-border-subtle transition-colors duration-150',
                    'hover:bg-gh-card-hover focus-visible:bg-gh-card-hover focus-visible:outline-none',
                  )}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn('tabular-nums px-3', rowPy, col.className)}
                    >
                      {col.render
                        ? col.render(row)
                        : String((row as Record<string, unknown>)[col.key] ?? '')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile card view (<768px) */}
      <div className={cn('block md:hidden', className)}>
        {loading ? (
          <div className="space-y-2 p-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} variant="rect" className="h-20 w-full" />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <div className="p-4">
            {emptyState ?? (
              <div className="py-8 text-center text-xs text-gh-subtle">No data</div>
            )}
          </div>
        ) : (
          <div className="space-y-2 p-2">
            {sorted.map((row) => (
              <div
                key={keyExtractor(row)}
                tabIndex={0}
                className="rounded-md border border-gh-border-subtle bg-gh-card p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {columns.map((col) => (
                  <div key={col.key} className="flex items-baseline justify-between gap-2 py-0.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-gh-subtle">
                      {col.header}
                    </span>
                    <span className="tabular-nums text-xs text-gh-text">
                      {col.render
                        ? col.render(row)
                        : String((row as Record<string, unknown>)[col.key] ?? '')}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
