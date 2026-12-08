"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type ToastFn = (message: string, ms?: number) => void;
const ToastContext = createContext<ToastFn>(() => {});

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback<ToastFn>((msg, ms = 3200) => {
    setMessage(msg);
    if (timer.current) clearTimeout(timer.current);
    if (ms > 0) timer.current = setTimeout(() => setMessage(null), ms);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-3">
        {message && (
          <div className="max-w-full rounded-full bg-tinta px-5 py-3 text-[15px] font-semibold text-papel shadow-lg">{message}</div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
