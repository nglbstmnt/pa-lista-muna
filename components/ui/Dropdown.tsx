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

/** Returns the selected-option tick icon used in the dropdown list. */
function Tick() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
      <path d="M4 13l5 5L20 6" fill="none" stroke="#C8331F" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Returns the dropdown's direction-aware chevron icon. */
function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className={cn("flex-none transition-transform", open && "rotate-180")}>
      <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Renders an accessible custom select with keyboard navigation and a positioned option list;
 * used wherever the app needs a styled single-choice control.
 */
export function Dropdown({ value, options, onChange, ariaLabel, id, placeholder = "Pumili…", className, size = "md", disabled }: DropdownProps) {
  const autoId = useId();
  const listId = `${id ?? autoId}-list`;
  const [isOpen, setIsOpen] = useState(false);
  const [activeOptionIndex, setActiveOptionIndex] = useState(0);
  const [listPosition, setListPosition] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typedSearchRef = useRef({ text: "", lastTypedAt: 0 });

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = options[selectedIndex];

  /** Calculates and stores the option panel position relative to its trigger button. */
  const updateListPosition = useCallback(() => {
    const buttonBounds = buttonRef.current?.getBoundingClientRect();
    if (!buttonBounds) return;
    const spaceBelowButton = window.innerHeight - buttonBounds.bottom;
    const shouldOpenUp =
      spaceBelowButton < Math.min(PANEL_MAX, options.length * 46 + 16) && buttonBounds.top > spaceBelowButton;
    setListPosition({
      top: shouldOpenUp ? buttonBounds.top - 8 : buttonBounds.bottom + 8,
      left: buttonBounds.left,
      width: Math.max(buttonBounds.width, 220),
      up: shouldOpenUp,
    });
  }, [options.length]);

  /** Opens the option list and focuses its current selection. */
  const openList = () => {
    if (disabled) return;
    setActiveOptionIndex(selectedIndex >= 0 ? selectedIndex : 0);
    updateListPosition();
    setIsOpen(true);
  };

  /** Closes the option list and optionally returns keyboard focus to its trigger. */
  const close = (focusButton = true) => {
    setIsOpen(false);
    if (focusButton) buttonRef.current?.focus();
  };

  /** Selects an option, notifies the parent, and closes the list. */
  const choose = (optionIndex: number) => {
    const option = options[optionIndex];
    if (option) onChange(option.value);
    close();
  };

  // Keep the panel attached to the button while open; close when clicking elsewhere.
  useLayoutEffect(() => {
    if (!isOpen) return;
    updateListPosition();
    /** Closes the list when a mouse press occurs outside the trigger and panel. */
    const handleMouseDown = (mouseEvent: MouseEvent) => {
      const eventTarget = mouseEvent.target as Node;
      if (!buttonRef.current?.contains(eventTarget) && !listRef.current?.contains(eventTarget)) close(false);
    };
    /** Repositions the open panel after viewport movement outside the panel itself. */
    const handlePositionChange = (event: Event) => {
      if (listRef.current?.contains(event.target as Node)) return;
      updateListPosition();
    };
    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("resize", handlePositionChange);
    window.addEventListener("scroll", handlePositionChange, true);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("resize", handlePositionChange);
      window.removeEventListener("scroll", handlePositionChange, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, updateListPosition]);

  // Scroll the active option into view.
  useEffect(() => {
    if (!isOpen) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${activeOptionIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [isOpen, activeOptionIndex]);

  /** Supports opening, navigating, selecting, and closing options from the keyboard. */
  const handleKeyDown = (keyboardEvent: KeyboardEvent) => {
    if (!isOpen) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(keyboardEvent.key)) {
        keyboardEvent.preventDefault();
        openList();
      }
      return;
    }
    if (keyboardEvent.key === "Escape" || keyboardEvent.key === "Tab") {
      if (keyboardEvent.key === "Escape") keyboardEvent.preventDefault();
      close(keyboardEvent.key === "Escape");
    } else if (keyboardEvent.key === "ArrowDown") {
      keyboardEvent.preventDefault();
      setActiveOptionIndex((activeIndex) => Math.min(options.length - 1, activeIndex + 1));
    } else if (keyboardEvent.key === "ArrowUp") {
      keyboardEvent.preventDefault();
      setActiveOptionIndex((activeIndex) => Math.max(0, activeIndex - 1));
    } else if (keyboardEvent.key === "Home") {
      keyboardEvent.preventDefault();
      setActiveOptionIndex(0);
    } else if (keyboardEvent.key === "End") {
      keyboardEvent.preventDefault();
      setActiveOptionIndex(options.length - 1);
    } else if (keyboardEvent.key === "Enter" || keyboardEvent.key === " ") {
      keyboardEvent.preventDefault();
      choose(activeOptionIndex);
    } else if (keyboardEvent.key.length === 1 && /\S/.test(keyboardEvent.key)) {
      // Type-ahead: jump to the first option starting with the typed letters.
      const currentTime = Date.now();
      const typedSearch = typedSearchRef.current;
      typedSearch.text = currentTime - typedSearch.lastTypedAt > 700
        ? keyboardEvent.key.toLowerCase()
        : typedSearch.text + keyboardEvent.key.toLowerCase();
      typedSearch.lastTypedAt = currentTime;
      const matchingOptionIndex = options.findIndex((option) => option.label.toLowerCase().startsWith(typedSearch.text));
      if (matchingOptionIndex >= 0) setActiveOptionIndex(matchingOptionIndex);
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-activedescendant={isOpen ? `${listId}-${activeOptionIndex}` : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (isOpen ? close() : openList())}
        onKeyDown={handleKeyDown}
        className={cn(
          "inline-flex w-full items-center justify-between gap-2 rounded-xl border-[1.5px] border-tinta bg-white px-3 text-left text-tinta transition",
          size === "md" ? "min-h-11 text-base" : "min-h-10 text-[15px]",
          isOpen ? "bg-tindahan/25 shadow-[3px_3px_0_#1A1714]" : "hover:bg-kraft/60",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <span className={cn("min-w-0 truncate", !selected && "text-muted")}>{selected ? selected.label : placeholder}</span>
        <Chevron open={isOpen} />
      </button>

      {isOpen && listPosition && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          tabIndex={-1}
          style={{
            position: "fixed",
            left: Math.min(listPosition.left, window.innerWidth - listPosition.width - 8),
            width: listPosition.width,
            maxHeight: PANEL_MAX,
            ...(listPosition.up ? { bottom: window.innerHeight - listPosition.top } : { top: listPosition.top }),
            // Red notebook margin, drawn as a background so it stays put while the list scrolls.
            backgroundImage: "linear-gradient(to right, transparent 45px, #E8A396 45px, #E8A396 47px, transparent 47px)",
          }}
          className={cn(
            "z-[60] overflow-y-auto bg-white overscroll-contain rounded-2xl border-[1.5px] border-tinta py-1.5 shadow-[5px_5px_0_#1A1714]",
            "motion-safe:animate-[dropdown-in_120ms_ease-out]",
          )}
        >
          {options.map((option, optionIndex) => {
            const isSelected = option.value === value;
            const isActive = optionIndex === activeOptionIndex;
            return (
              <li
                key={option.value}
                id={`${listId}-${optionIndex}`}
                data-index={optionIndex}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveOptionIndex(optionIndex)}
                onMouseDown={(mouseEvent) => mouseEvent.preventDefault()}
                onClick={() => choose(optionIndex)}
                className={cn(
                  "relative flex min-h-11 cursor-pointer items-center gap-2 border-b border-ruled py-2 pr-3 pl-[58px] last:border-b-0",
                  isActive && "bg-tindahan/30",
                )}
              >
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2">{isSelected && <Tick />}</span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate", isSelected ? "font-semibold" : "font-medium")}>{option.label}</span>
                  {option.hint && <span className="block truncate text-[13px] text-muted">{option.hint}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
