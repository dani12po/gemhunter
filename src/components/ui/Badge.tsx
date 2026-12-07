import React from 'react';

interface BadgeProps {
  variant?: 'success' | 'warning' | 'danger' | 'neutral' | 'info';
  size?: 'sm' | 'md';
  children: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  size = 'sm',
  children,
  className = '',
}) => {
  const sizeClasses: Record<string, string> = {
    sm: 'text-[10px] px-1.5 py-0.5',
    md: 'text-xs px-2 py-1',
  };

  const variantClasses: Record<string, string> = {
    success: 'bg-gem-green/10 border border-gem-green text-gem-green',
    warning: 'bg-gem-amber/10 border border-gem-amber text-gem-amber',
    danger:  'bg-gem-red/10 border border-gem-red text-gem-red',
    neutral: 'bg-gem-card-hover border border-gem-border text-gem-muted',
    info:    'bg-gem-blue/10 border border-gem-blue text-gem-blue',
  };

  return (
    <span
      className={`inline-flex items-center font-bold ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
};
