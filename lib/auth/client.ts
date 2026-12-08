"use client";

// Browser-side Neon Auth client. It talks to this app's /api/auth routes.
import { createAuthClient } from "@neon/auth/next";

export const authClient = createAuthClient();
