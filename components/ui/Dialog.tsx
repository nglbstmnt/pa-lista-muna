"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  /** Hide the close button (e.g. for confirmations). */
  hideClose?: boolean;
}

/** Native <dialog> with the yellow signboard header. */
export function Dialog({ open, onClose, title, children, footer, wide, hideClose }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={cn(
        "m-auto max-h-[calc(100vh-24px)] rounded-[22px] border-[1.5px] border-tinta bg-papel p-0 text-tinta",
        wide ? "w-[min(1100px,calc(100vw-24px))]" : "w-[min(560px,calc(100vw-24px))]",
      )}
    >
      {open && (
        <div className="flex max-h-[calc(100vh-27px)] flex-col">
          <div className="flex items-center justify-between gap-3 border-b-2 border-tinta bg-tindahan px-5 py-4 text-tinta">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">{title}</h2>
            {!hideClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Isara"
                className="grid size-11 place-items-center rounded-full border-[1.5px] border-tinta text-2xl leading-none"
              >
                ×
              </button>
            )}
          </div>
          <div className="flex flex-col gap-4 overflow-y-auto px-5 py-5">{children}</div>
          {footer && <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 pb-5">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
