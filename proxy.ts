// Next.js 16 proxy (formerly middleware): sends anyone who isn't signed in to /login.
// API routes also check the session themselves.
import { NextResponse, type NextRequest } from "next/server";
import { authConfigured, getAuth } from "@/lib/auth/server";

type Guard = (request: NextRequest) => Promise<Response> | Response;
let guard: Guard | null = null;

export default function proxy(request: NextRequest) {
  // Without the sign-in settings, let pages through; they show what's missing.
  if (!authConfigured()) return NextResponse.next();
  if (!guard) guard = getAuth().middleware({ loginUrl: "/login" }) as Guard;
  return guard(request);
}

export const config = {
  matcher: ["/((?!api|login|_next/static|_next/image|icon.svg|pdf.worker.min.mjs|favicon.ico).*)"],
};
