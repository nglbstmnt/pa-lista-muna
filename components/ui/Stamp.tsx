import { cn } from "@/lib/cn";

/** The "BAWAL UTANG" stamp — shown only on a card that is over its limit. */
export function Stamp({ className, children = "BAWAL UTANG" }: { className?: string; children?: string }) {
  return (
    <div
      className={cn(
        "pointer-events-none -rotate-12 rounded-xl border-[5px] border-sign bg-white/90 px-3.5 py-1.5",
        "font-display text-2xl font-extrabold tracking-[2px] text-sign",
        className,
      )}
    >
      {children}
    </div>
  );
}
