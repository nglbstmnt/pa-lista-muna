import type { Card, Expense, ExpenseFilters } from "./types";
import { daysInMonth, parseLocal, today, ymd } from "./format";

const onDay = (year: number, month: number, day: number) => new Date(year, month, Math.min(day, daysInMonth(year, month)));

/** Most recent statement date strictly before today. */
export function lastStatementDate(card: Card): Date | null {
  if (!card.statementDay) return null;
  const currentDate = today();
  let year = currentDate.getFullYear();
  let month = currentDate.getMonth();
  let statementDate = onDay(year, month, card.statementDay);
  if (statementDate >= currentDate) {
    month -= 1;
    if (month < 0) { month = 11; year -= 1; }
    statementDate = onDay(year, month, card.statementDay);
  }
  return statementDate;
}

/** Next due date on or after today. */
export function nextDueDate(card: Card): Date | null {
  if (!card.dueDay) return null;
  const currentDate = today();
  let year = currentDate.getFullYear();
  let month = currentDate.getMonth();
  let dueDate = onDay(year, month, card.dueDay);
  if (dueDate < currentDate) {
    month += 1;
    if (month > 11) { month = 0; year += 1; }
    dueDate = onDay(year, month, card.dueDay);
  }
  return dueDate;
}

export const daysUntil = (date: Date) => Math.round((date.getTime() - today().getTime()) / 864e5);

export interface CardStats {
  balance: number;
  cycleSpend: number;
  due: Date | null;
  daysToDue: number | null;
  usedPct: number | null;
  overLimit: boolean;
}

export function cardStats(card: Card, expenses: Expense[]): CardStats {
  const cardExpenses = expenses.filter((expense) => expense.cardId === card.id);
  const balance = cardExpenses
    .filter((expense) => expense.status !== "Paid")
    .reduce((sum, expense) => sum + expense.amount, 0);
  const statementDate = lastStatementDate(card);
  const todayKey = ymd(today());
  const cycleSpend = cardExpenses
    .filter((expense) => expense.amount > 0 && expense.date <= todayKey && (!statementDate || (parseLocal(expense.date) ?? 0) > statementDate))
    .reduce((sum, expense) => sum + expense.amount, 0);
  const dueDate = nextDueDate(card);
  return {
    balance,
    cycleSpend,
    due: dueDate,
    daysToDue: dueDate ? daysUntil(dueDate) : null,
    usedPct: card.limit > 0 ? Math.max(0, (balance / card.limit) * 100) : null,
    overLimit: card.limit > 0 && balance > card.limit,
  };
}

export function filterExpenses(expenses: Expense[], cards: Card[], filters: ExpenseFilters): Expense[] {
  const searchQuery = filters.query.trim().toLowerCase();
  const knownCardIds = new Set(cards.map((card) => card.id));
  return expenses
    .filter((expense) => filters.month === "all" || expense.date.startsWith(filters.month))
    .filter((expense) =>
      filters.card === "all" ||
      (filters.card === "none" ? !knownCardIds.has(expense.cardId) : expense.cardId === filters.card),
    )
    .filter((expense) => filters.category === "all" || expense.category === filters.category)
    .filter((expense) => !searchQuery || `${expense.merchant} ${expense.notes}`.toLowerCase().includes(searchQuery))
    .sort((firstExpense, secondExpense) =>
      secondExpense.date.localeCompare(firstExpense.date) || secondExpense.added.localeCompare(firstExpense.added),
    );
}

export function categoryTotals(expenses: Expense[], month: string, cardId: string) {
  const totals = new Map<string, number>();
  for (const expense of expenses) {
    if (!expense.date.startsWith(month) || expense.amount <= 0) continue;
    if (cardId !== "all" && expense.cardId !== cardId) continue;
    totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amount);
  }
  return [...totals.entries()].sort((firstCategory, secondCategory) => secondCategory[1] - firstCategory[1]);
}

/** "BPI · •••• 4821" for dropdown hints. */
export const cardHint = (card: Card) =>
  [card.bank && card.name ? card.bank : "", card.last4 ? `•••• ${card.last4}` : ""].filter(Boolean).join(" · ") || undefined;

export const cardLabel = (card?: Card | null) =>
  card ? `${card.name || card.bank || "Card"}${card.last4 ? ` •••• ${card.last4}` : ""}` : "Walang card";
