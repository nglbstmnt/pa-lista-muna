"use client";

import { useEffect, useRef, useState } from "react";
import type { SessionUser } from "@/lib/types";
import { SignOutButton } from "./auth/SignOutButton";

/** Google avatar with a small menu holding the account email and "Mag-sign out". */
export function UserMenu({ user }: { user: SessionUser }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const initial = (user.name || user.email || "?").trim().charAt(0).toUpperCase();

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account: ${user.email ?? user.name ?? ""}`}
        onClick={() => setOpen((v) => !v)}
        className="grid size-11 place-items-center overflow-hidden rounded-full border-[1.5px] border-tinta bg-papel font-display text-lg font-extrabold"
      >
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.image} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
        ) : (
          initial
        )}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-64 rounded-2xl border-[1.5px] border-tinta bg-white p-3 text-tinta shadow-lg">
          <p className="truncate font-semibold">{user.name || "Ikaw"}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
          <SignOutButton className="mt-3 min-h-11 w-full rounded-full border-[1.5px] border-tinta font-semibold hover:bg-kraft" />
        </div>
      )}
    </div>
  );
}
