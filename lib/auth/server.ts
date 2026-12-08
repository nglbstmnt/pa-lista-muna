// Server-side Neon Auth (Managed Better Auth). Users live in your Neon project.
// Created on first use, so a build or a page load without the env vars doesn't crash.
import { createNeonAuth } from "@neon/auth/next/server";

type NeonAuth = ReturnType<typeof createNeonAuth>;
let instance: NeonAuth | null = null;

export const authConfigured = () =>
  !!process.env.NEON_AUTH_BASE_URL && (process.env.NEON_AUTH_COOKIE_SECRET ?? "").length >= 32;

export function getAuth(): NeonAuth {
  if (!authConfigured()) throw new Error("Neon Auth is not configured (NEON_AUTH_BASE_URL / NEON_AUTH_COOKIE_SECRET).");
  if (!instance) {
    instance = createNeonAuth({
      baseUrl: process.env.NEON_AUTH_BASE_URL!,
      cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
      logLevel: "warn",
    });
  }
  return instance;
}
