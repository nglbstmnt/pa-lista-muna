import { NextResponse } from "next/server";
import { currentUser } from "./auth/session";
import { dbConfigured } from "./db";

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });

export function fail(err: unknown) {
  const e = err as { status?: number; message?: string; code?: string };
  // Postgres foreign-key / unique violations come back as codes 23503 / 23505.
  if (e?.code === "23505") return NextResponse.json({ error: "Nandiyan na ang record na ito." }, { status: 409 });
  if (e?.code === "23503") return NextResponse.json({ error: "Hindi na makita ang card. I-refresh muna." }, { status: 409 });
  const status = typeof e?.status === "number" && e.status >= 400 ? e.status : 400;
  return NextResponse.json({ error: e?.message || "May nangyaring mali." }, { status });
}

/**
 * Checks the Neon Auth session, the ALLOWED_EMAILS list and that the database is configured.
 * Returns the user's id, or a response to send back.
 */
export async function requireUser(opts: { db?: boolean } = { db: true }): Promise<{ userId: string } | { response: NextResponse }> {
  const state = await currentUser();
  if (state.status === "signed-out") return { response: NextResponse.json({ error: "Mag-sign in muna." }, { status: 401 }) };
  if (state.status === "blocked") return { response: NextResponse.json({ error: "Hindi pinapayagan ang account na ito." }, { status: 403 }) };
  const userId = state.user.id;
  if (opts.db !== false && !dbConfigured()) {
    return { response: NextResponse.json({ error: "Walang DATABASE_URL. I-connect ang Neon database." }, { status: 503 }) };
  }
  return { userId };
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new Error("Invalid request body.");
  }
}
