import { markCardPaid } from "@/lib/repo";
import { fail, ok, readJson, requireUser } from "@/lib/route-utils";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  try {
    const { cardId } = await readJson<{ cardId?: string }>(request);
    if (!cardId) throw new Error("Walang card.");
    const changed = await markCardPaid(user.userId, String(cardId));
    return ok({ changed });
  } catch (error) {
    return fail(error);
  }
}
