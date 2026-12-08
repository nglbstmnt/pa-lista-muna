"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

export interface DropdownOption {
  value: string;
  label: string;
  /** Small grey text under the label (e.g. a card's last 4 digits). */
  hint?: string;
}

interface DropdownProps {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  id?: string;
  placeholder?: string;
  className?: string;
  /** Compact height for dense tables. */
  size?: "md" | "sm";
  disabled?: boolean;
}

const PANEL_MAX = 300;

/** Red tick from the PaLista mark, shown beside the chosen option. */
function Tick() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
      <path d="M4 13l5 5L20 6" fill="none" stroke="#C8331F" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className={cn("flex-none transition-transform", open && "rotate-180")}>
      <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Custom select styled like the moodboard: when open, a kuwaderno page (ruled blue lines,
 * red margin) with an ink border and a hard sign-board shadow. The chosen line is bold with a
 * red tick; the line under the pointer/keyboard is yellow. Keyboard: arrows, Home/End,
 * Enter/Space, Esc, type to jump.
 */
export function Dropdown({ value, options, onChange, ariaLabel, id, placeholder = "Pumili…", className, size = "md", disabled }: DropdownProps) {
  const autoId = useId();
  const listId = `${id ?? autoId}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = options[selectedIndex];

  const place = useCallback(() => {
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom;
    const up = below < Math.min(PANEL_MAX, options.length * 46 + 16) && r.top > below;
    setPos({ top: up ? r.top - 8 : r.bottom + 8, left: r.left, width: Math.max(r.width, 220), up });
  }, [options.length]);

  const openList = () => {
    if (disabled) return;
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    place();
    setOpen(true);
  };

  const close = (focusButton = true) => {
    setOpen(false);
    if (focusButton) button.current?.focus();
  };

  const choose = (i: number) => {
    const o = options[i];
    if (o) onChange(o.value);
    close();
  };

  // Keep the panel attached to the button while open; close when clicking elsewhere.
  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!button.current?.contains(t) && !list.current?.contains(t)) close(false);
    };
    const onMove = (e: Event) => {
      if (list.current?.contains(e.target as Node)) return;
      place();
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, place]);

  // Scroll the active option into view.
  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onKey = (e: KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.preventDefault();
      close(e.key === "Escape");
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(options.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(active);
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      // Type-ahead: jump to the first option starting with the typed letters.
      const now = Date.now();
      const t = typed.current;
      t.text = now - t.at > 700 ? e.key.toLowerCase() : t.text + e.key.toLowerCase();
      t.at = now;
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(t.text));
      if (i >= 0) setActive(i);
    }
  };

  return (
    <>
      <button
        ref={button}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKey}
        className={cn(
          "inline-flex w-full items-center justify-between gap-2 rounded-xl border-[1.5px] border-tinta bg-white px-3 text-left text-tinta transition",
          size === "md" ? "min-h-11 text-base" : "min-h-10 text-[15px]",
          open ? "bg-tindahan/25 shadow-[3px_3px_0_#1A1714]" : "hover:bg-kraft/60",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <span className={cn("min-w-0 truncate", !selected && "text-muted")}>{selected ? selected.label : placeholder}</span>
        <Chevron open={open} />
      </button>

      {open && pos && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          tabIndex={-1}
          style={{
            position: "fixed",
            left: Math.min(pos.left, window.innerWidth - pos.width - 8),
            width: pos.width,
            maxHeight: PANEL_MAX,
            ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }),
            // Red notebook margin, drawn as a background so it stays put while the list scrolls.
            backgroundImage: "linear-gradient(to right, transparent 45px, #E8A396 45px, #E8A396 47px, transparent 47px)",
          }}
          className={cn(
            "z-[60] overflow-y-auto bg-white overscroll-contain rounded-2xl border-[1.5px] border-tinta py-1.5 shadow-[5px_5px_0_#1A1714]",
            "motion-safe:animate-[dropdown-in_120ms_ease-out]",
          )}
        >
          {options.map((o, i) => {
            const isSelected = o.value === value;
            const isActive = i === active;
            return (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
                className={cn(
                  "relative flex min-h-11 cursor-pointer items-center gap-2 border-b border-ruled py-2 pr-3 pl-[58px] last:border-b-0",
                  isActive && "bg-tindahan/30",
                )}
              >
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2">{isSelected && <Tick />}</span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate", isSelected ? "font-semibold" : "font-medium")}>{o.label}</span>
                  {o.hint && <span className="block truncate text-[13px] text-muted">{o.hint}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
