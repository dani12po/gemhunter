'use client';

import React, { useEffect, useState } from 'react';
import { useToast, ToastItem } from './useToast';

const borderColor: Record<ToastItem['variant'], string> = {
  success: '#5cb85c',
  warning: '#f5a623',
  error:   '#d9534f',
  info:    '#5b9bd5',
};

interface ToastEntryProps {
  toast: ToastItem;
  onRemove: (id: string) => void;
}

const ToastEntry: React.FC<ToastEntryProps> = ({ toast, onRemove }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Enter
    const enterTimer = setTimeout(() => setVisible(true), 10);
    // Auto-dismiss
    const duration = toast.duration ?? 4000;
    const dismissTimer = setTimeout(() => {
      setVisible(false);
      setTimeout(() => onRemove(toast.id), 300);
    }, duration);

    return () => {
      clearTimeout(enterTimer);
      clearTimeout(dismissTimer);
    };
  }, [toast.id, toast.duration, onRemove]);

  const role = toast.variant === 'success' || toast.variant === 'info' ? 'status' : 'alert';

  return (
    <div
      role={role}
      aria-live={role === 'alert' ? 'assertive' : 'polite'}
      className="bg-gem-surface border border-gem-border text-gem-text text-sm px-4 py-3 flex items-start gap-3 max-w-sm w-full shadow-xl transition-all duration-300"
      style={{
        borderLeft: `3px solid ${borderColor[toast.variant]}`,
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(-8px)',
      }}
    >
      <span className="flex-1 text-xs">{toast.message}</span>
      <button
        aria-label="Close"
        onClick={() => {
          setVisible(false);
          setTimeout(() => onRemove(toast.id), 300);
        }}
        className="text-gem-subtle hover:text-gem-text text-sm leading-none flex-shrink-0"
      >
        ✕
      </button>
    </div>
  );
};

export const Toast: React.FC = () => {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 z-50 flex flex-col gap-2"
      aria-label="Notifications"
    >
      {toasts.map(t => (
        <ToastEntry key={t.id} toast={t} onRemove={removeToast} />
      ))}
    </div>
  );
};
