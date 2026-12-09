"use client";

import { useEffect, useRef, useState } from "react";
import type { SessionUser } from "@/lib/types";
import { SignOutButton } from "./auth/SignOutButton";

/** Renders the user's avatar and account menu, including the sign-out action. */
export function UserMenu({ user }: { user: SessionUser }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    /** Closes the account menu when a mouse click lands outside its container. */
    const closeOnOutsideClick = (mouseEvent: MouseEvent) =>
      !menuRef.current?.contains(mouseEvent.target as Node) && setIsMenuOpen(false);
    /** Closes the account menu when the user presses Escape. */
    const closeOnEscape = (keyboardEvent: KeyboardEvent) => keyboardEvent.key === "Escape" && setIsMenuOpen(false);
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isMenuOpen]);

  const avatarInitial = (user.name || user.email || "?").trim().charAt(0).toUpperCase();

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={isMenuOpen}
        aria-label={`Account: ${user.email ?? user.name ?? ""}`}
        onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
        className="grid size-11 place-items-center overflow-hidden rounded-full border-[1.5px] border-tinta bg-papel font-display text-lg font-extrabold"
      >
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.image} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
        ) : (
          avatarInitial
        )}
      </button>
      {isMenuOpen && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-64 rounded-2xl border-[1.5px] border-tinta bg-white p-3 text-tinta shadow-lg">
          <p className="truncate font-semibold">{user.name || "Ikaw"}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
          <SignOutButton className="mt-3 min-h-11 w-full rounded-full border-[1.5px] border-tinta font-semibold hover:bg-kraft" />
        </div>
      )}
    </div>
  );
}
