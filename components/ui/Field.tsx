import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const control =
  "min-h-11 w-full rounded-xl border-[1.5px] border-tinta bg-white px-3 text-base text-tinta placeholder:text-muted/70";

/** Associates a visible label with the form control rendered inside it. */
export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5 text-sm font-semibold", className)}>
      {label}
      {children}
    </label>
  );
}

/** Renders a consistently styled native text or value input. */
export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, className)} {...props} />;
}

/** Renders a consistently styled native select control with its options. */
export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(control, "pr-8", className)} {...props}>
      {children}
    </select>
  );
}

/** Renders a consistently styled multi-line text input. */
export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, "min-h-[72px] py-2.5", className)} {...props} />;
}

/** Renders validation feedback only when an error message is provided. */
export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="text-sm font-semibold text-sign">{children}</p>;
}

/** Renders secondary helper text beneath a form control. */
export function Hint({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}
