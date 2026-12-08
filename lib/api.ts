// Browser-side wrappers around the app's API routes.
import type { Card, DataResponse, Expense, SoaResult } from "./types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body?.error || `May nangyaring mali (${res.status}).`);
  return body;
}

const json = (method: string, data: unknown): RequestInit => ({ method, body: JSON.stringify(data) });

export const api = {
  data: () => request<DataResponse>("/api/data"),

  addCard: (c: Partial<Card>) => request<{ card: Card }>("/api/cards", json("POST", c)),
  updateCard: (c: Card) => request<{ card: Card }>(`/api/cards/${encodeURIComponent(c.id)}`, json("PUT", c)),
  deleteCard: (id: string) => request<{ ok: true }>(`/api/cards/${encodeURIComponent(id)}`, { method: "DELETE" }),

  addExpenses: (expenses: Partial<Expense>[], newCard?: Partial<Card>) =>
    request<{ added: number; cardId?: string }>("/api/expenses", json("POST", { expenses, newCard })),
  updateExpense: (e: Expense) => request<{ expense: Expense }>(`/api/expenses/${encodeURIComponent(e.id)}`, json("PUT", e)),
  deleteExpense: (id: string) => request<{ ok: true }>(`/api/expenses/${encodeURIComponent(id)}`, { method: "DELETE" }),
  markPaid: (cardId: string) => request<{ changed: number }>("/api/expenses/mark-paid", json("POST", { cardId })),

  analyzeSoa: (input: { text?: string; images?: { data: string; mediaType: string }[] }) =>
    request<SoaResult>("/api/soa", json("POST", input)),
};
