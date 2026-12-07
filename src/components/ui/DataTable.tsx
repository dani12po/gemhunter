import React from 'react';
import { Skeleton } from './Skeleton';

interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  emptySlot?: React.ReactNode;
  loading?: boolean;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  emptySlot,
  loading = false,
  className = '',
}: DataTableProps<T>) {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="min-w-full text-gem-text text-sm">
        <thead className="bg-gem-surface sticky top-0">
          <tr>
            {columns.map(col => (
              <th
                key={col.key}
                className={`text-left px-3 py-2 text-[10px] uppercase tracking-wider text-gem-subtle border-b border-gem-border ${col.className ?? ''}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-gem-border-subtle">
                  {columns.map(col => (
                    <td key={col.key} className="px-3 py-2">
                      <Skeleton variant="line" />
                    </td>
                  ))}
                </tr>
              ))
            : data.length === 0
              ? (
                <tr>
                  <td colSpan={columns.length} className="px-3 py-4">
                    {emptySlot ?? (
                      <div className="text-center text-gem-subtle text-xs py-8">No data</div>
                    )}
                  </td>
                </tr>
              )
              : data.map(row => (
                  <tr
                    key={keyExtractor(row)}
                    className="border-b border-gem-border-subtle hover:bg-gem-card-hover transition-colors"
                  >
                    {columns.map(col => (
                      <td
                        key={col.key}
                        className={`px-3 py-2 tabular-nums ${col.className ?? ''}`}
                      >
                        {col.render
                          ? col.render(row)
                          : String((row as Record<string, unknown>)[col.key] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
        </tbody>
      </table>
    </div>
  );
}
