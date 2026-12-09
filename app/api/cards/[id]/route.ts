import { deleteCard, updateCard } from "@/lib/repo";
import { fail, ok, readJson, requireUser } from "@/lib/route-utils";
import { cleanCard } from "@/lib/validate";

export const dynamic = "force-dynamic";
type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: RouteContext) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  try {
    const { id: cardId } = await params;
    const card = cleanCard(await readJson(request), cardId);
    await updateCard(user.userId, card);
    return ok({ card });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  try {
    const { id: cardId } = await params;
    await deleteCard(user.userId, cardId);
    return ok({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
