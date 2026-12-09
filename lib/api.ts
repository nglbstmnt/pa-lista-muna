// Browser-side wrappers around the app's API routes.
import type { Card, DataResponse, Expense } from "./types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  const responseBody = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(responseBody?.error || `May nangyaring mali (${response.status}).`);
  return responseBody;
}

const json = (method: string, data: unknown): RequestInit => ({ method, body: JSON.stringify(data) });

export const api = {
  data: () => request<DataResponse>("/api/data"),

  addCard: (card: Partial<Card>) => request<{ card: Card }>("/api/cards", json("POST", card)),
  updateCard: (card: Card) => request<{ card: Card }>(`/api/cards/${encodeURIComponent(card.id)}`, json("PUT", card)),
  deleteCard: (cardId: string) => request<{ ok: true }>(`/api/cards/${encodeURIComponent(cardId)}`, { method: "DELETE" }),

  addExpenses: (expenses: Partial<Expense>[], newCard?: Partial<Card>) =>
    request<{ added: number; cardId?: string }>("/api/expenses", json("POST", { expenses, newCard })),
  updateExpense: (expense: Expense) =>
    request<{ expense: Expense }>(`/api/expenses/${encodeURIComponent(expense.id)}`, json("PUT", expense)),
  deleteExpense: (expenseId: string) => request<{ ok: true }>(`/api/expenses/${encodeURIComponent(expenseId)}`, { method: "DELETE" }),
  markPaid: (cardId: string) => request<{ changed: number }>("/api/expenses/mark-paid", json("POST", { cardId })),
};
