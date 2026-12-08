import { addExpenses } from "@/lib/repo";
import { fail, ok, readJson, requireUser } from "@/lib/route-utils";
import { cleanCard, cleanExpense } from "@/lib/validate";

export const dynamic = "force-dynamic";

/** Adds one or many expenses. With `newCard`, creates that card first and files the expenses under it. */
export async function POST(req: Request) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  try {
    const body = await readJson<{ expenses?: Record<string, unknown>[]; newCard?: Record<string, unknown> }>(req);
    const items = Array.isArray(body.expenses) ? body.expenses : [];
    if (!items.length) throw new Error("Walang ilalagay.");
    if (items.length > 1000) throw new Error("Masyadong marami sa isang beses (max 1000).");

    const newCard = body.newCard ? cleanCard(body.newCard) : undefined;
    const expenses = items.map((x) => cleanExpense(newCard ? { ...x, cardId: newCard.id } : x));
    await addExpenses(user.userId, expenses, newCard);
    return ok({ added: expenses.length, cardId: newCard?.id }, 201);
  } catch (err) {
    return fail(err);
  }
}
