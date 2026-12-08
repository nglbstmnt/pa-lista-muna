"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

type ConfirmFn = (message: string, confirmLabel?: string) => Promise<boolean>;
const ConfirmContext = createContext<ConfirmFn>(async () => false);

/** In-page replacement for window.confirm. */
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ message: string; label: string } | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((message, label = "Oo") => {
    setState({ message, label });
    return new Promise<boolean>((resolve) => (resolver.current = resolve));
  }, []);

  const done = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setState(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={!!state}
        onClose={() => done(false)}
        title="Sigurado ka?"
        hideClose
        footer={
          <>
            <Button onClick={() => done(false)}>Huwag na</Button>
            <Button variant="danger" onClick={() => done(true)}>
              {state?.label}
            </Button>
          </>
        }
      >
        <p>{state?.message}</p>
      </Dialog>
    </ConfirmContext.Provider>
  );
}
