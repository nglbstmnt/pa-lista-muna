"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/cn";

export const SOA_ACCEPT = ".pdf,.csv,.txt,image/png,image/jpeg,image/webp";

export function Dropzone({ onFile }: { onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files[0];
          if (f) onFile(f);
        }}
        className={cn(
          "rounded-[18px] border-[2.5px] border-dashed border-tinta p-7 text-center transition",
          over ? "bg-tindahan/30" : "bg-white hover:bg-tindahan/10",
        )}
      >
        <span className="block font-display text-[22px] font-bold">Ilagay dito ang SOA mo</span>
        <span className="mt-1.5 block text-sm text-muted">PDF (kahit may password), larawan ng statement, o CSV. Pindutin para pumili.</span>
      </button>
      <input
        ref={input}
        type="file"
        accept={SOA_ACCEPT}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
    </>
  );
}
