import { AnimatePresence, motion } from 'framer-motion';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlertTriangleIcon, CheckCircleIcon, SparklesIcon, XIcon } from './Icons.tsx';

type ToastVariant = 'success' | 'info' | 'error';

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'success') => {
      const id = nextToastId++;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 2800);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:bottom-6 sm:right-6 sm:px-0"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((toast) => {
            const styles =
              toast.variant === 'success'
                ? 'border-emerald-200 bg-white/95 text-slate-900 shadow-[0_12px_32px_-8px_rgb(16_185_129/0.25)]'
                : toast.variant === 'error'
                  ? 'border-rose-200 bg-white/95 text-slate-900 shadow-[0_12px_32px_-8px_rgb(244_63_94/0.25)]'
                  : 'border-indigo-200 bg-white/95 text-slate-900 shadow-[0_12px_32px_-8px_rgb(99_102_241/0.25)]';

            const iconColor =
              toast.variant === 'success'
                ? 'text-emerald-600'
                : toast.variant === 'error'
                  ? 'text-rose-600'
                  : 'text-indigo-600';

            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                className={`pointer-events-auto flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 backdrop-blur-xl ${styles}`}
              >
                <span className={`shrink-0 ${iconColor}`}>
                  {toast.variant === 'success' ? (
                    <CheckCircleIcon className="h-4 w-4" />
                  ) : toast.variant === 'error' ? (
                    <AlertTriangleIcon className="h-4 w-4" />
                  ) : (
                    <SparklesIcon className="h-4 w-4" />
                  )}
                </span>
                <span className="flex-1 text-xs font-medium">{toast.message}</span>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss notification"
                  className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return { showToast: () => {} };
  }
  return ctx;
}
