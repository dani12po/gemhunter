import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  change?: number;
  accentColor?: string;
  sparklineSlot?: React.ReactNode;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  change,
  accentColor,
  sparklineSlot,
  className = '',
}) => {
  const changePositive = change !== undefined && change > 0;
  const changeNegative = change !== undefined && change < 0;

  return (
    <div
      className={`bg-gem-card border border-gem-border-subtle relative ${className}`}
      style={{ borderTop: `2px solid ${accentColor ?? '#444444'}` }}
    >
      <div className="p-[10px_14px]">
        <div className="text-gem-subtle text-[10px] uppercase tracking-wider mb-1">
          {label}
        </div>
        <div className="text-gem-text text-xl font-bold tabular-nums font-mono">
          {value}
        </div>
        {change !== undefined && (
          <div
            className={`text-xs font-bold mt-0.5 ${
              changePositive ? 'text-gem-green' : changeNegative ? 'text-gem-red' : 'text-gem-muted'
            }`}
          >
            {changePositive ? '▲' : changeNegative ? '▼' : ''}
            {' '}
            {Math.abs(change).toFixed(2)}%
          </div>
        )}
      </div>
      {sparklineSlot && (
        <div className="absolute bottom-2 right-2">
          {sparklineSlot}
        </div>
      )}
    </div>
  );
};
