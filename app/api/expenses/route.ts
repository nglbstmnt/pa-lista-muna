import { addExpenses } from "@/lib/repo";
import { fail, ok, readJson, requireUser } from "@/lib/route-utils";
import { cleanCard, cleanExpense } from "@/lib/validate";

export const dynamic = "force-dynamic";

/** Adds one or many expenses. With `newCard`, creates that card first and files the expenses under it. */
export async function POST(request: Request) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  try {
    const requestBody = await readJson<{ expenses?: Record<string, unknown>[]; newCard?: Record<string, unknown> }>(request);
    const expenseItems = Array.isArray(requestBody.expenses) ? requestBody.expenses : [];
    if (!expenseItems.length) throw new Error("Walang ilalagay.");
    if (expenseItems.length > 1000) throw new Error("Masyadong marami sa isang beses (max 1000).");

    const newCard = requestBody.newCard ? cleanCard(requestBody.newCard) : undefined;
    const expenses = expenseItems.map((expenseData) => cleanExpense(newCard ? { ...expenseData, cardId: newCard.id } : expenseData));
    await addExpenses(user.userId, expenses, newCard);
    return ok({ added: expenses.length, cardId: newCard?.id }, 201);
  } catch (error) {
    return fail(error);
  }
}
