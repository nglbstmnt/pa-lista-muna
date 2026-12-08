import { addCard } from "@/lib/repo";
import { fail, ok, readJson, requireUser } from "@/lib/route-utils";
import { cleanCard } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  try {
    const card = cleanCard(await readJson(req));
    await addCard(user.userId, card);
    return ok({ card }, 201);
  } catch (err) {
    return fail(err);
  }
}
