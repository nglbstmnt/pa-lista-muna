// Server-only data access. Every function is scoped to one user's rows.
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { Card, Expense } from "./types";

const { cards, expenses } = schema;

export class NotFoundError extends Error {
  status = 404;
  constructor(message = "Hindi na makita ang linyang ito. I-refresh muna.") {
    super(message);
  }
}

type CardRow = typeof cards.$inferSelect;
type ExpenseRow = typeof expenses.$inferSelect;

const toCard = (r: CardRow): Card => ({
  id: r.id,
  name: r.name,
  bank: r.bank,
  last4: r.last4,
  limit: Number(r.creditLimit) || 0,
  statementDay: r.statementDay,
  dueDay: r.dueDay,
  notes: r.notes,
});

const toExpense = (r: ExpenseRow): Expense => ({
  id: r.id,
  date: r.date,
  cardId: r.cardId ?? "",
  merchant: r.merchant,
  category: r.category,
  amount: Number(r.amount) || 0,
  status: r.status === "Paid" ? "Paid" : "Unpaid",
  source: r.source,
  notes: r.notes,
  added: r.createdAt.toISOString(),
});

const cardValues = (userId: string, c: Card) => ({
  id: c.id,
  userId,
  name: c.name,
  bank: c.bank,
  last4: c.last4,
  creditLimit: String(c.limit || 0),
  statementDay: c.statementDay,
  dueDay: c.dueDay,
  notes: c.notes,
});

const expenseValues = (userId: string, e: Expense, cardId: string | null) => ({
  id: e.id,
  userId,
  date: e.date,
  cardId,
  merchant: e.merchant,
  category: e.category,
  amount: String(e.amount),
  status: e.status,
  source: e.source,
  notes: e.notes,
  ...(e.added ? { createdAt: new Date(e.added) } : {}),
});

/** Card ids that belong to this user, so an expense can never point at someone else's card. */
async function ownCardIds(userId: string, ids: string[]): Promise<Set<string>> {
  const wanted = [...new Set(ids.filter(Boolean))];
  if (!wanted.length) return new Set();
  const db = await getDb();
  const rows = await db.select({ id: cards.id }).from(cards).where(and(eq(cards.userId, userId), inArray(cards.id, wanted)));
  return new Set(rows.map((r) => r.id));
}

export async function readAll(userId: string) {
  const db = await getDb();
  const [c, e] = await Promise.all([
    db.select().from(cards).where(eq(cards.userId, userId)).orderBy(cards.createdAt),
    db.select().from(expenses).where(eq(expenses.userId, userId)).orderBy(desc(expenses.date), desc(expenses.createdAt)),
  ]);
  return { cards: c.map(toCard), expenses: e.map(toExpense) };
}

export async function addCard(userId: string, card: Card) {
  const db = await getDb();
  await db.insert(cards).values(cardValues(userId, card));
}

export async function updateCard(userId: string, card: Card) {
  const db = await getDb();
  const { id: _id, userId: _u, ...rest } = cardValues(userId, card);
  void _id;
  void _u;
  const r = await db.update(cards).set(rest).where(and(eq(cards.id, card.id), eq(cards.userId, userId))).returning({ id: cards.id });
  if (!r.length) throw new NotFoundError();
}

/** Deleting a card keeps its expenses; they become "Walang card". */
export async function deleteCard(userId: string, id: string) {
  const db = await getDb();
  const r = await db.delete(cards).where(and(eq(cards.id, id), eq(cards.userId, userId))).returning({ id: cards.id });
  if (!r.length) throw new NotFoundError();
}

/** Adds expenses, optionally creating a new card first, in one atomic batch. */
export async function addExpenses(userId: string, list: Expense[], newCard?: Card) {
  const db = await getDb();
  const owned = await ownCardIds(userId, list.map((e) => e.cardId));
  const rows = list.map((e) => expenseValues(userId, e, newCard ? newCard.id : owned.has(e.cardId) ? e.cardId : null));
  if (newCard) {
    await db.batch([db.insert(cards).values(cardValues(userId, newCard)), db.insert(expenses).values(rows)]);
  } else {
    await db.insert(expenses).values(rows);
  }
}

export async function updateExpense(userId: string, e: Expense) {
  const db = await getDb();
  const owned = await ownCardIds(userId, [e.cardId]);
  const rest = {
    date: e.date,
    cardId: owned.has(e.cardId) ? e.cardId : null,
    merchant: e.merchant,
    category: e.category,
    amount: String(e.amount),
    status: e.status,
    source: e.source,
    notes: e.notes,
  };
  const r = await db
    .update(expenses)
    .set(rest)
    .where(and(eq(expenses.id, e.id), eq(expenses.userId, userId)))
    .returning({ id: expenses.id });
  if (!r.length) throw new NotFoundError();
}

export async function deleteExpense(userId: string, id: string) {
  const db = await getDb();
  const r = await db.delete(expenses).where(and(eq(expenses.id, id), eq(expenses.userId, userId))).returning({ id: expenses.id });
  if (!r.length) throw new NotFoundError();
}

/** Sets every unpaid expense of a card to Paid. Returns how many changed. */
export async function markCardPaid(userId: string, cardId: string): Promise<number> {
  const db = await getDb();
  const r = await db
    .update(expenses)
    .set({ status: "Paid" })
    .where(and(eq(expenses.userId, userId), eq(expenses.cardId, cardId), ne(expenses.status, "Paid")))
    .returning({ id: expenses.id });
  return r.length;
}
