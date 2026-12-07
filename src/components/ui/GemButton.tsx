import React from 'react';

interface GemButtonProps {
  children: React.ReactNode;
  variant?: 'default' | 'accent' | 'green' | 'red';
  size?: 'sm' | 'md';
  disabled?: boolean;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  title?: string;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
}

export const GemButton: React.FC<GemButtonProps> = ({
  children,
  variant = 'default',
  size = 'md',
  disabled = false,
  onClick,
  title,
  className = '',
  type = 'button',
}) => {
  const sizeClasses = size === 'sm' ? 'text-[11px] px-2 py-1' : 'text-[12px] px-[14px] py-[5px]';

  const variantStyle: Record<string, React.CSSProperties> = {
    default: {
      background: '#383838',
      border: '1px solid #555',
      borderTopColor: '#666',
      borderBottomColor: '#333',
      color: '#e8e8e8',
    },
    accent: {
      background: '#c7871c',
      border: '1px solid #a06010',
      borderTopColor: '#f5a623',
      color: '#fff',
    },
    green: {
      background: '#449944',
      border: '1px solid #336633',
      borderTopColor: '#5cb85c',
      color: '#fff',
    },
    red: {
      background: '#b03030',
      border: '1px solid #882222',
      borderTopColor: '#d9534f',
      color: '#fff',
    },
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex items-center justify-center font-bold cursor-pointer transition-colors duration-100 whitespace-nowrap gem-focus ${sizeClasses} ${disabled ? 'opacity-35 cursor-default' : ''} ${className}`}
      style={variantStyle[variant]}
    >
      {children}
    </button>
  );
};
