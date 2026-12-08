// Sends anyone who isn't signed in to /login. API routes also check the session themselves.
// (On Next.js 16+, rename this file to proxy.ts.)
import { NextResponse, type NextRequest } from "next/server";
import { authConfigured, getAuth } from "@/lib/auth/server";

type Middleware = (req: NextRequest) => Promise<Response> | Response;
let guard: Middleware | null = null;

export default function middleware(req: NextRequest) {
  // Without the sign-in settings, let pages through; they show what's missing.
  if (!authConfigured()) return NextResponse.next();
  if (!guard) guard = getAuth().middleware({ loginUrl: "/login" }) as Middleware;
  return guard(req);
}

export const config = {
  matcher: ["/((?!api|login|_next/static|_next/image|icon.svg|pdf.worker.min.mjs|favicon.ico).*)"],
};
