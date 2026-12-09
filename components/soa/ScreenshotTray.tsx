"use client";

import { useEffect, useMemo } from "react";
import { Button } from "../ui/Button";

interface Props {
  files: File[];
  onRemove: (index: number) => void;
  onClear: () => void;
  onRead: () => void;
}

/** Renders removable screenshot previews and actions for reading or clearing the queued files. */
export function ScreenshotTray({ files, onRemove, onClear, onRead }: Props) {
  const imageUrls = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => imageUrls.forEach((imageUrl) => URL.revokeObjectURL(imageUrl)), [imageUrls]);

  if (!files.length) return null;
  return (
    <section aria-label="Mga screenshot na babasahin" className="rounded-[18px] border-[1.5px] border-tinta bg-white p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">
          {files.length} screenshot na babasahin
          <span className="ml-2 font-hand text-xl font-normal text-muted">mag-paste pa kung may kasunod</span>
        </p>
        <button type="button" onClick={onClear} className="text-sm font-semibold text-muted underline underline-offset-2 hover:text-tinta">
          Alisin lahat
        </button>
      </div>
      <ul className="flex gap-3 overflow-x-auto pt-2 pr-2 pb-1">
        {files.map((file, fileIndex) => (
          <li key={`${file.name}-${fileIndex}`} className="relative flex-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrls[fileIndex]}
              alt={`Screenshot ${fileIndex + 1}`}
              className="h-36 w-24 rounded-xl border-[1.5px] border-tinta bg-white object-contain object-top shadow-[3px_3px_0_#1A1714]"
            />
            <span className="absolute bottom-1.5 left-1.5 rounded-full bg-tinta px-2 py-0.5 text-[11px] font-semibold text-papel">{fileIndex + 1}</span>
            <button
              type="button"
              onClick={() => onRemove(fileIndex)}
              aria-label={`Alisin ang screenshot ${fileIndex + 1}`}
              className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full border-[1.5px] border-tinta bg-papel text-base leading-none font-bold hover:bg-tindahan"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <Button variant="dark" className="mt-4 w-full" onClick={onRead}>
        Basahin ang {files.length} screenshot
      </Button>
    </section>
  );
}
