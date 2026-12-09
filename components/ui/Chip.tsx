import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "yellow" | "ink" | "paper" | "red" | "green" | "kraft" | "pink";

const tones: Record<Tone, string> = {
  yellow: "bg-tindahan text-tinta",
  ink: "bg-tinta text-papel",
  paper: "bg-papel text-tinta",
  red: "bg-sign text-white",
  green: "bg-[#D7F0DF] text-[#1F5C38]",
  kraft: "bg-kraft text-tinta",
  pink: "bg-[#FBE3DE] text-[#8E2414]",
};

/** Renders a compact status label using the selected color tone. */
export function Chip({ tone = "yellow", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", tones[tone], className)}>
      {children}
    </span>
  );
}
