import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  loading = false,
  children,
  className = '',
  disabled,
  ...rest
}) => {
  const sizeClasses: Record<string, string> = {
    sm: 'h-7 text-xs px-3',
    md: 'h-8 text-sm px-4',
    lg: 'h-10 text-base px-6',
  };

  const variantClasses: Record<string, string> = {
    primary:   'bg-gem-amber text-gem-bg font-bold hover:bg-gem-amber-dim border border-gem-amber-dim',
    secondary: 'bg-gem-card border border-gem-border text-gem-text hover:bg-gem-card-hover',
    ghost:     'bg-transparent text-gem-muted hover:bg-gem-card border border-transparent',
    danger:    'bg-gem-red-dim border border-gem-red text-gem-red hover:bg-gem-red hover:text-white',
  };

  return (
    <button
      className={`inline-flex items-center justify-center font-bold cursor-pointer transition-colors duration-100 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-gem-amber ${sizeClasses[size]} ${variantClasses[variant]} ${(disabled || loading) ? 'opacity-40 cursor-default' : ''} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && (
        <span className="inline-block w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
      )}
      {children}
    </button>
  );
};
