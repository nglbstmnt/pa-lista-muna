"use client";

import { useRef, useState } from "react";
import { canReadClipboard, readClipboardImages } from "@/lib/clipboard";
import { cn } from "@/lib/cn";
import { Button } from "../ui/Button";

export const SOA_ACCEPT = ".pdf,.csv,.txt,image/png,image/jpeg,image/webp";

/** Renders a file drop area and clipboard action, forwarding files or read errors to its parent. */
export function Dropzone({ onFiles, onError }: { onFiles: (files: File[]) => void; onError?: (message: string) => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [pasteSupported] = useState(canReadClipboard);
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

  /** Reads clipboard screenshots and forwards either the files or an error to the parent. */
  async function pasteFromClipboard() {
    try {
      onFiles(await readClipboardImages());
    } catch (caughtError) {
      onError?.(caughtError instanceof Error ? caughtError.message : String(caughtError));
    }
  }
  return (
    <>
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(dragEvent) => {
          dragEvent.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={(dropEvent) => {
          dropEvent.preventDefault();
          setIsDraggingOver(false);
          const files = Array.from(dropEvent.dataTransfer.files);
          if (files.length) onFiles(files);
        }}
        className={cn(
          "rounded-[18px] border-[2.5px] border-dashed border-tinta p-7 text-center transition",
          isDraggingOver ? "bg-tindahan/30" : "bg-white hover:bg-tindahan/10",
        )}
      >
        <span className="block font-display text-[22px] font-bold">Ilagay dito ang SOA o screenshot</span>
        <span className="mt-1.5 block text-sm text-muted">
          PDF galing sa bangko (kahit may password), CSV, o mga screenshot ng transaction list. Puwedeng ilang screenshot nang sabay. Pindutin para pumili.
        </span>
      </button>
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm text-muted">
        <span>
          o i-paste ang screenshot:{" "}
          <kbd className="rounded-md border-[1.5px] border-tinta bg-white px-1.5 py-0.5 font-sans text-xs font-semibold text-tinta">{isMac ? "⌘" : "Ctrl"}</kbd>
          {" + "}
          <kbd className="rounded-md border-[1.5px] border-tinta bg-white px-1.5 py-0.5 font-sans text-xs font-semibold text-tinta">V</kbd>
        </span>
        {pasteSupported && (
          <Button size="sm" variant="yellow" onClick={pasteFromClipboard}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="8" y="2" width="8" height="4" rx="1" />
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
            </svg>
            I-paste ang screenshot
          </Button>
        )}
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept={SOA_ACCEPT}
        multiple
        hidden
        onChange={(changeEvent) => {
          const files = Array.from(changeEvent.target.files ?? []);
          changeEvent.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}
