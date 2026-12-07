import React from 'react';

interface PanelProps {
  children: React.ReactNode;
  title?: string;
  accentColor?: string;
  className?: string;
  padding?: boolean;
}

export const Panel: React.FC<PanelProps> = ({
  children,
  title,
  accentColor,
  className = '',
  padding = true,
}) => {
  return (
    <div
      className={`bg-gem-surface border border-gem-border-subtle ${className}`}
      style={{ borderTop: `2px solid ${accentColor ?? '#3a3a3a'}` }}
    >
      {title && (
        <div className="text-gem-subtle text-[10px] uppercase tracking-wider px-3 pt-2 pb-1 border-b border-gem-border-subtle">
          {title}
        </div>
      )}
      <div className={padding ? 'p-3' : ''}>{children}</div>
    </div>
  );
};
