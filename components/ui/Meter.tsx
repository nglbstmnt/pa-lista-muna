import { cn } from "@/lib/cn";

/** Renders a capped progress bar for the used portion of a credit limit. */
export function Meter({ value, tone = "yellow", track = "dark" }: { value: number; tone?: "yellow" | "red"; track?: "dark" | "light" }) {
  const percentage = Math.max(0, Math.min(100, value));
  return (
    <div
      role="img"
      aria-label={`${Math.round(value)}% of limit used`}
      className={cn("h-2.5 overflow-hidden rounded-full", track === "dark" ? "bg-ink-soft" : "bg-kraft")}
    >
      <div className={cn("h-full rounded-full", tone === "red" ? "bg-sign" : "bg-tindahan")} style={{ width: `${percentage}%` }} />
    </div>
  );
}
