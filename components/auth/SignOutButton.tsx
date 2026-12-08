"use client";

import { useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth/client";

/** Ends the Neon Auth session and goes back to /login. */
export function SignOutButton({ className, children = "Mag-sign out" }: { className?: string; children?: ReactNode }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      role="menuitem"
      disabled={busy}
      className={className}
      onClick={async () => {
        setBusy(true);
        try {
          await authClient.signOut();
        } finally {
          window.location.href = "/login";
        }
      }}
    >
      {busy ? "Nagsa-sign out…" : children}
    </button>
  );
}
