import React from 'react';

interface SkeletonProps {
  variant?: 'line' | 'circle' | 'rect';
  width?: string;
  height?: string;
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  variant = 'line',
  width,
  height,
  className = '',
}) => {
  const baseClasses = 'bg-gem-card animate-pulse';

  const variantClasses: Record<string, string> = {
    line:   'h-4 rounded w-full',
    circle: 'rounded-full',
    rect:   'rounded',
  };

  const style: React.CSSProperties = {};
  if (width)  style.width  = width;
  if (height) style.height = height;

  return (
    <div
      className={`${baseClasses} ${variantClasses[variant]} ${className}`}
      style={style}
    />
  );
};
