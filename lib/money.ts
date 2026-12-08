import type { Card, Expense, ExpenseFilters } from "./types";
import { daysInMonth, parseLocal, today, ymd } from "./format";

const onDay = (y: number, m: number, day: number) => new Date(y, m, Math.min(day, daysInMonth(y, m)));

/** Most recent statement date strictly before today. */
export function lastStatementDate(card: Card): Date | null {
  if (!card.statementDay) return null;
  const t = today();
  let y = t.getFullYear();
  let m = t.getMonth();
  let d = onDay(y, m, card.statementDay);
  if (d >= t) {
    m -= 1;
    if (m < 0) { m = 11; y -= 1; }
    d = onDay(y, m, card.statementDay);
  }
  return d;
}

/** Next due date on or after today. */
export function nextDueDate(card: Card): Date | null {
  if (!card.dueDay) return null;
  const t = today();
  let y = t.getFullYear();
  let m = t.getMonth();
  let d = onDay(y, m, card.dueDay);
  if (d < t) {
    m += 1;
    if (m > 11) { m = 0; y += 1; }
    d = onDay(y, m, card.dueDay);
  }
  return d;
}

export const daysUntil = (d: Date) => Math.round((d.getTime() - today().getTime()) / 864e5);

export interface CardStats {
  balance: number;
  cycleSpend: number;
  due: Date | null;
  daysToDue: number | null;
  usedPct: number | null;
  overLimit: boolean;
}

export function cardStats(card: Card, expenses: Expense[]): CardStats {
  const mine = expenses.filter((e) => e.cardId === card.id);
  const balance = mine.filter((e) => e.status !== "Paid").reduce((a, e) => a + e.amount, 0);
  const since = lastStatementDate(card);
  const todayKey = ymd(today());
  const cycleSpend = mine
    .filter((e) => e.amount > 0 && e.date <= todayKey && (!since || (parseLocal(e.date) ?? 0) > since))
    .reduce((a, e) => a + e.amount, 0);
  const due = nextDueDate(card);
  return {
    balance,
    cycleSpend,
    due,
    daysToDue: due ? daysUntil(due) : null,
    usedPct: card.limit > 0 ? Math.max(0, (balance / card.limit) * 100) : null,
    overLimit: card.limit > 0 && balance > card.limit,
  };
}

export function filterExpenses(expenses: Expense[], cards: Card[], f: ExpenseFilters): Expense[] {
  const q = f.query.trim().toLowerCase();
  const known = new Set(cards.map((c) => c.id));
  return expenses
    .filter((e) => f.month === "all" || e.date.startsWith(f.month))
    .filter((e) => f.card === "all" || (f.card === "none" ? !known.has(e.cardId) : e.cardId === f.card))
    .filter((e) => f.category === "all" || e.category === f.category)
    .filter((e) => !q || `${e.merchant} ${e.notes}`.toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date) || b.added.localeCompare(a.added));
}

export function categoryTotals(expenses: Expense[], month: string, cardId: string) {
  const totals = new Map<string, number>();
  for (const e of expenses) {
    if (!e.date.startsWith(month) || e.amount <= 0) continue;
    if (cardId !== "all" && e.cardId !== cardId) continue;
    totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount);
  }
  return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}

/** "BPI · •••• 4821" for dropdown hints. */
export const cardHint = (c: Card) => [c.bank && c.name ? c.bank : "", c.last4 ? `•••• ${c.last4}` : ""].filter(Boolean).join(" · ") || undefined;

export const cardLabel = (c?: Card | null) =>
  c ? `${c.name || c.bank || "Card"}${c.last4 ? ` •••• ${c.last4}` : ""}` : "Walang card";
