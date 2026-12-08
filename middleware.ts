// Sends anyone who isn't signed in to /login. API routes also check the session themselves.
// (On Next.js 16+, rename this file to proxy.ts.)
import { auth } from "@/lib/auth/server";

export default auth.middleware({ loginUrl: "/login" });

export const config = {
  matcher: ["/((?!api|login|_next/static|_next/image|icon.svg|pdf.worker.min.mjs|favicon.ico).*)"],
};
