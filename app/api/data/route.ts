import { dbConfigured } from "@/lib/db";
import { readAll } from "@/lib/repo";
import { ok, requireUser } from "@/lib/route-utils";
import type { DataResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireUser({ db: false });
  if ("response" in user) return user.response;
  if (!dbConfigured()) return ok({ configured: false, missing: ["DATABASE_URL"] } satisfies DataResponse);
  try {
    const { cards, expenses } = await readAll(user.userId);
    return ok({ configured: true, cards, expenses } satisfies DataResponse);
  } catch (error) {
    return ok({ configured: false, missing: [], error: error instanceof Error ? error.message : String(error) } satisfies DataResponse);
  }
}
