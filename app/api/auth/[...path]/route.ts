// Neon Auth endpoints (sign-in, OAuth callback, session, sign-out).
import { authConfigured, getAuth } from "@/lib/auth/server";

type Handler = (req: Request, ctx: { params: Promise<{ path: string[] }> }) => Promise<Response> | Response;
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

const forward =
  (method: Method): Handler =>
  (req, ctx) => {
    if (!authConfigured()) return Response.json({ error: "Neon Auth is not configured." }, { status: 503 });
    const handlers = getAuth().handler() as Record<Method, Handler>;
    return handlers[method](req, ctx);
  };

export const GET = forward("GET");
export const POST = forward("POST");
export const PUT = forward("PUT");
export const PATCH = forward("PATCH");
export const DELETE = forward("DELETE");
