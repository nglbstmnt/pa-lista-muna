import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Variant = "dark" | "light" | "yellow" | "danger" | "ghost";
type Size = "md" | "sm";

const variants: Record<Variant, string> = {
  dark: "bg-tinta text-tindahan border-tinta hover:bg-ink-soft",
  light: "bg-white text-tinta border-tinta hover:bg-kraft",
  yellow: "bg-tindahan text-tinta border-tindahan hover:brightness-95",
  danger: "bg-sign text-white border-sign hover:brightness-95",
  ghost: "bg-transparent text-current border-current/40 hover:border-tindahan",
};

const sizes: Record<Size, string> = {
  md: "min-h-11 px-5 text-base",
  sm: "min-h-10 px-3.5 text-sm",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

/** Renders a styled native button while preserving its standard button props. */
export function Button({ variant = "light", size = "md", className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border-[1.5px] font-semibold transition",
        "disabled:cursor-wait disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}

/** Renders an icon-only button with an accessible text label. */
export function IconButton({ className, label, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn("grid size-11 place-items-center rounded-full border-[1.5px] border-current transition hover:bg-black/5", className)}
      {...props}
    />
  );
}
