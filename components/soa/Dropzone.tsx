"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/cn";

export const SOA_ACCEPT = ".pdf,.csv,.txt,image/png,image/jpeg,image/webp";

export function Dropzone({ onFiles }: { onFiles: (files: File[]) => void }) {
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
          const files = Array.from(e.dataTransfer.files);
          if (files.length) onFiles(files);
        }}
        className={cn(
          "rounded-[18px] border-[2.5px] border-dashed border-tinta p-7 text-center transition",
          over ? "bg-tindahan/30" : "bg-white hover:bg-tindahan/10",
        )}
      >
        <span className="block font-display text-[22px] font-bold">Ilagay dito ang SOA o screenshot</span>
        <span className="mt-1.5 block text-sm text-muted">
          PDF galing sa bangko (kahit may password), CSV, o mga screenshot ng transaction list. Puwedeng ilang screenshot nang sabay. Pindutin para pumili.
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept={SOA_ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}
