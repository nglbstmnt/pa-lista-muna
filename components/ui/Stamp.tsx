import { cn } from "@/lib/cn";

/** Renders a decorative warning stamp, used on cards that exceed their limit. */
export function Stamp({ className, children = "BAWAL UTANG", size = "md" }: { className?: string; children?: string; size?: "md" | "sm" }) {
  return (
    <div
      className={cn(
        "pointer-events-none rounded-xl border-sign bg-white/90 font-display font-extrabold whitespace-nowrap text-sign",
        size === "md" ? "-rotate-12 border-[5px] px-3.5 py-1.5 text-2xl tracking-[2px]" : "-rotate-6 border-4 px-3 py-0.5 text-lg tracking-[1.5px]",
        className,
      )}
    >
      {children}
    </div>
  );
}
