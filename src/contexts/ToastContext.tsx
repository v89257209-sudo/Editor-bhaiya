import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastKind = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  title: string;
  message?: string;
  kind: ToastKind;
  createdAt: number;
}

interface ToastContextValue {
  toasts: ToastMessage[];
  history: ToastMessage[];
  notify: (toast: Omit<ToastMessage, 'id' | 'createdAt'>) => void;
  dismiss: (id: string) => void;
  clearHistory: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [history, setHistory] = useState<ToastMessage[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((tid) => window.clearTimeout(tid));
      timers.clear();
    };
  }, []);

  const dismiss = useCallback((id: string) => {
    const tid = timersRef.current.get(id);
    if (tid !== undefined) {
      window.clearTimeout(tid);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (input: Omit<ToastMessage, 'id' | 'createdAt'>) => {
      const item: ToastMessage = {
        ...input,
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
      };
      setToasts((prev) => [item, ...prev].slice(0, 4));
      setHistory((prev) => [item, ...prev].slice(0, 30));
      const tid = window.setTimeout(() => {
        timersRef.current.delete(item.id);
        setToasts((prev) => prev.filter((t) => t.id !== item.id));
      }, input.kind === 'error' ? 6500 : 4200);
      timersRef.current.set(item.id, tid);
    },
    []
  );

  const clearHistory = useCallback(() => setHistory([]), []);

  return (
    <ToastContext.Provider value={{ toasts, history, notify, dismiss, clearHistory }}>
      {children}
      {/* Accessible non-blocking toast stack above modals and overlays */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed left-3 right-3 top-16 z-[80] flex flex-col items-end gap-2 sm:left-auto sm:right-5 sm:top-20 sm:w-80"
        >
          {toasts.map((t) => {
            const Icon =
              t.kind === 'success'
                ? CheckCircle2
                : t.kind === 'error'
                ? XCircle
                : t.kind === 'warning'
                ? AlertTriangle
                : Info;
            const tone =
              t.kind === 'success'
                ? 'border-emerald-400/35 bg-[#0f1715]/95 text-emerald-100'
                : t.kind === 'error'
                ? 'border-rose-400/35 bg-[#1b1014]/95 text-rose-100'
                : t.kind === 'warning'
                ? 'border-amber-400/35 bg-[#1a160e]/95 text-amber-100'
                : 'border-sky-400/35 bg-[#101522]/95 text-sky-100';
            return (
              <div
                key={t.id}
                className={`pointer-events-auto flex w-full items-start gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-xl ${tone}`}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white">{t.title}</p>
                  {t.message && <p className="mt-0.5 text-[11px] leading-snug opacity-85">{t.message}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="Dismiss notification"
                  className="rounded p-0.5 opacity-70 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
