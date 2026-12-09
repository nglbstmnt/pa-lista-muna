import { cn } from "@/lib/cn";

/** Renders a labeled summary value with supporting text and an optional warning style. */
export function StatTile({ label, value, sub, warn }: { label: string; value: string; sub: string; warn?: boolean }) {
  return (
    <div className="rounded-[20px] border-[1.5px] border-tinta bg-white px-5 py-4">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className={cn("font-display text-[clamp(28px,3.4vw,40px)] leading-tight font-extrabold tracking-tight whitespace-nowrap", warn && "text-sign")}>
        {value}
      </p>
      <p className="text-sm text-muted">{sub}</p>
    </div>
  );
}
