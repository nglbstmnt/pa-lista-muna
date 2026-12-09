"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/** Renders a clickable and drop-enabled SOA upload tile that forwards selected files. */
export function UploadTile({ onOpen }: { onOpen: (files?: File[]) => void }) {
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  return (
    <button
      type="button"
      onClick={() => onOpen()}
      onDragOver={(dragEvent) => {
        dragEvent.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={(dropEvent) => {
        dropEvent.preventDefault();
        setIsDraggingOver(false);
        const files = Array.from(dropEvent.dataTransfer.files);
        if (files.length) onOpen(files);
      }}
      className={cn("w-full rounded-[22px] border-[3px] border-dashed bg-sign p-6 text-left text-white", isDraggingOver ? "border-tindahan" : "border-transparent")}
    >
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
        <path d="M14 3v6h6" />
        <path d="M12 18v-6M9 15l3 3 3-3" />
      </svg>
      <h3 className="mt-3 font-display text-3xl leading-tight font-extrabold tracking-tight">I-upload ang SOA o screenshot</h3>
      <p className="mt-2 text-[15px]">PDF, CSV o screenshot ng transactions. Babasahin ko ang bawat linya dito mismo sa browser mo, ikaw ang magche-check bago ilista.</p>
    </button>
  );
}
