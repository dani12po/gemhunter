import React from 'react';

interface CardProps {
  variant?: 'default' | 'bordered' | 'elevated';
  className?: string;
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({ variant = 'default', className = '', children }) => {
  const base = 'bg-gem-card';
  const variants: Record<string, string> = {
    default:  'bg-gem-card',
    bordered: 'bg-gem-card border border-gem-border',
    elevated: 'bg-gem-card border border-gem-border shadow-lg shadow-black/40',
  };

  return (
    <div className={`${variants[variant]} ${className}`}>
      {children}
    </div>
  );
};
