import { deleteExpense, updateExpense } from "@/lib/repo";
import { fail, ok, readJson, requireUser } from "@/lib/route-utils";
import { cleanExpense } from "@/lib/validate";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  try {
    const { id } = await params;
    const expense = cleanExpense(await readJson(req), id);
    await updateExpense(user.userId, expense);
    return ok({ expense });
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  try {
    const { id } = await params;
    await deleteExpense(user.userId, id);
    return ok({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
