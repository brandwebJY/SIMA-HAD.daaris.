'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X, XCircle } from 'lucide-react';

type ToastVariant = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (opts: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (opts: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { ...opts, id }]);
      setTimeout(() => removeToast(id), 5000);
    },
    [removeToast]
  );

  const styles: Record<ToastVariant, { bg: string; icon: React.ReactNode }> = {
    success: {
      bg: 'border-emerald-500 bg-emerald-50 text-emerald-950',
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />,
    },
    error: {
      bg: 'border-rose-500 bg-rose-50 text-rose-950',
      icon: <XCircle className="h-5 w-5 text-rose-600 shrink-0" />,
    },
    warning: {
      bg: 'border-amber-500 bg-amber-50 text-amber-950',
      icon: <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />,
    },
    info: {
      bg: 'border-slate-400 bg-white text-slate-900',
      icon: <Info className="h-5 w-5 text-slate-600 shrink-0" />,
    },
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="no-print fixed bottom-4 right-4 z-[100] flex max-w-sm flex-col gap-2 w-[calc(100vw-2rem)]"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-start gap-3 rounded-xl border-l-4 p-3.5 shadow-lg transition-all duration-200 ${styles[t.variant].bg}`}
          >
            {styles[t.variant].icon}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold leading-snug">{t.title}</p>
              {t.description ? (
                <p className="mt-0.5 text-xs opacity-85 leading-relaxed">{t.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              className="rounded-md p-1 opacity-60 hover:opacity-100 transition"
              aria-label="Tutup notifikasi"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
