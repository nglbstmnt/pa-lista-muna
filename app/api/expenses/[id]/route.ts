import { deleteExpense, updateExpense } from "@/lib/repo";
import { fail, ok, readJson, requireUser } from "@/lib/route-utils";
import { cleanExpense } from "@/lib/validate";

export const dynamic = "force-dynamic";
type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: RouteContext) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  try {
    const { id: expenseId } = await params;
    const expense = cleanExpense(await readJson(request), expenseId);
    await updateExpense(user.userId, expense);
    return ok({ expense });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  try {
    const { id: expenseId } = await params;
    await deleteExpense(user.userId, expenseId);
    return ok({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
