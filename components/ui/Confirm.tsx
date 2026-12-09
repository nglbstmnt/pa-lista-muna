"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

type ConfirmFn = (message: string, confirmLabel?: string) => Promise<boolean>;
const ConfirmContext = createContext<ConfirmFn>(async () => false);

/** Returns the confirmation requester supplied by ConfirmProvider to its descendants. */
export const useConfirm = () => useContext(ConfirmContext);

/** Provides an accessible in-app confirmation dialog and its boolean-returning request function. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [confirmationRequest, setConfirmationRequest] = useState<{ message: string; label: string } | null>(null);
  const resolver = useRef<((confirmed: boolean) => void) | null>(null);

  /** Opens the confirmation dialog and resolves when the user chooses an action. */
  const confirm = useCallback<ConfirmFn>((message, label = "Oo") => {
    setConfirmationRequest({ message, label });
    return new Promise<boolean>((resolve) => (resolver.current = resolve));
  }, []);

  /** Resolves the pending confirmation and closes its dialog. */
  const done = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setConfirmationRequest(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={!!confirmationRequest}
        onClose={() => done(false)}
        title="Sigurado ka?"
        hideClose
        footer={
          <>
            <Button onClick={() => done(false)}>Huwag na</Button>
            <Button variant="danger" onClick={() => done(true)}>
              {confirmationRequest?.label}
            </Button>
          </>
        }
      >
        <p>{confirmationRequest?.message}</p>
      </Dialog>
    </ConfirmContext.Provider>
  );
}
