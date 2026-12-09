"use client";

import { useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth/client";

/** Renders a button that ends the Neon Auth session and redirects to /login. */
export function SignOutButton({ className, children = "Mag-sign out" }: { className?: string; children?: ReactNode }) {
  const [isSigningOut, setIsSigningOut] = useState(false);
  return (
    <button
      type="button"
      role="menuitem"
      disabled={isSigningOut}
      className={className}
      onClick={async () => {
        setIsSigningOut(true);
        try {
          await authClient.signOut();
        } finally {
          window.location.href = "/login";
        }
      }}
    >
      {isSigningOut ? "Nagsa-sign out…" : children}
    </button>
  );
}
