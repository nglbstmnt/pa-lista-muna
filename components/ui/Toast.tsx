"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type ToastFn = (message: string, durationMilliseconds?: number) => void;
const ToastContext = createContext<ToastFn>(() => {});

/** Returns the toast notification function provided by ToastProvider. */
export const useToast = () => useContext(ToastContext);

/** Provides transient status messages to descendants and renders the live notification region. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Displays a message and clears it after the requested duration, if positive. */
  const toast = useCallback<ToastFn>((message, durationMilliseconds = 3200) => {
    setMessage(message);
    if (timer.current) clearTimeout(timer.current);
    if (durationMilliseconds > 0) timer.current = setTimeout(() => setMessage(null), durationMilliseconds);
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
