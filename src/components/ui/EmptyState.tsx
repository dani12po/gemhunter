import React from 'react';

interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className = '',
}) => {
  return (
    <div className={`flex flex-col items-center justify-center py-16 bg-gem-surface rounded text-center ${className}`}>
      {icon && (
        <div className="text-4xl text-gem-subtle mb-4" aria-hidden="true">
          {icon}
        </div>
      )}
      <h3 className="text-gem-text text-base font-bold mb-2">{title}</h3>
      {description && (
        <p className="text-gem-muted text-sm mb-4 max-w-xs">{description}</p>
      )}
      {action && <div>{action}</div>}
    </div>
  );
};
