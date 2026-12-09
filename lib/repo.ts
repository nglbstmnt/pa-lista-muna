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

const toCard = (row: CardRow): Card => ({
  id: row.id,
  name: row.name,
  bank: row.bank,
  last4: row.last4,
  limit: Number(row.creditLimit) || 0,
  statementDay: row.statementDay,
  dueDay: row.dueDay,
  notes: row.notes,
});

const toExpense = (row: ExpenseRow): Expense => ({
  id: row.id,
  date: row.date,
  cardId: row.cardId ?? "",
  merchant: row.merchant,
  category: row.category,
  amount: Number(row.amount) || 0,
  status: row.status === "Paid" ? "Paid" : "Unpaid",
  source: row.source,
  notes: row.notes,
  added: row.createdAt.toISOString(),
});

const cardValues = (userId: string, card: Card) => ({
  id: card.id,
  userId,
  name: card.name,
  bank: card.bank,
  last4: card.last4,
  creditLimit: String(card.limit || 0),
  statementDay: card.statementDay,
  dueDay: card.dueDay,
  notes: card.notes,
});

const expenseValues = (userId: string, expense: Expense, cardId: string | null) => ({
  id: expense.id,
  userId,
  date: expense.date,
  cardId,
  merchant: expense.merchant,
  category: expense.category,
  amount: String(expense.amount),
  status: expense.status,
  source: expense.source,
  notes: expense.notes,
  ...(expense.added ? { createdAt: new Date(expense.added) } : {}),
});

/** Card ids that belong to this user, so an expense can never point at someone else's card. */
async function ownCardIds(userId: string, ids: string[]): Promise<Set<string>> {
  const requestedCardIds = [...new Set(ids.filter(Boolean))];
  if (!requestedCardIds.length) return new Set();
  const db = await getDb();
  const cardRows = await db
    .select({ id: cards.id })
    .from(cards)
    .where(and(eq(cards.userId, userId), inArray(cards.id, requestedCardIds)));
  return new Set(cardRows.map((row) => row.id));
}

export async function readAll(userId: string) {
  const db = await getDb();
  const [cardRows, expenseRows] = await Promise.all([
    db.select().from(cards).where(eq(cards.userId, userId)).orderBy(cards.createdAt),
    db.select().from(expenses).where(eq(expenses.userId, userId)).orderBy(desc(expenses.date), desc(expenses.createdAt)),
  ]);
  return { cards: cardRows.map(toCard), expenses: expenseRows.map(toExpense) };
}

export async function addCard(userId: string, card: Card) {
  const db = await getDb();
  await db.insert(cards).values(cardValues(userId, card));
}

export async function updateCard(userId: string, card: Card) {
  const db = await getDb();
  const { id: cardIdToOmit, userId: userIdToOmit, ...cardFields } = cardValues(userId, card);
  void cardIdToOmit;
  void userIdToOmit;
  const updatedRows = await db
    .update(cards)
    .set(cardFields)
    .where(and(eq(cards.id, card.id), eq(cards.userId, userId)))
    .returning({ id: cards.id });
  if (!updatedRows.length) throw new NotFoundError();
}

/** Deleting a card keeps its expenses; they become "Walang card". */
export async function deleteCard(userId: string, cardId: string) {
  const db = await getDb();
  const deletedRows = await db
    .delete(cards)
    .where(and(eq(cards.id, cardId), eq(cards.userId, userId)))
    .returning({ id: cards.id });
  if (!deletedRows.length) throw new NotFoundError();
}

/** Adds expenses, optionally creating a new card first, in one atomic batch. */
export async function addExpenses(userId: string, expenseList: Expense[], newCard?: Card) {
  const db = await getDb();
  const ownedCardIds = await ownCardIds(userId, expenseList.map((expense) => expense.cardId));
  const expenseRows = expenseList.map((expense) =>
    expenseValues(userId, expense, newCard ? newCard.id : ownedCardIds.has(expense.cardId) ? expense.cardId : null),
  );
  if (newCard) {
    await db.batch([db.insert(cards).values(cardValues(userId, newCard)), db.insert(expenses).values(expenseRows)]);
  } else {
    await db.insert(expenses).values(expenseRows);
  }
}

export async function updateExpense(userId: string, expense: Expense) {
  const db = await getDb();
  const ownedCardIds = await ownCardIds(userId, [expense.cardId]);
  const rest = {
    date: expense.date,
    cardId: ownedCardIds.has(expense.cardId) ? expense.cardId : null,
    merchant: expense.merchant,
    category: expense.category,
    amount: String(expense.amount),
    status: expense.status,
    source: expense.source,
    notes: expense.notes,
  };
  const updatedRows = await db
    .update(expenses)
    .set(rest)
    .where(and(eq(expenses.id, expense.id), eq(expenses.userId, userId)))
    .returning({ id: expenses.id });
  if (!updatedRows.length) throw new NotFoundError();
}

export async function deleteExpense(userId: string, expenseId: string) {
  const db = await getDb();
  const deletedRows = await db
    .delete(expenses)
    .where(and(eq(expenses.id, expenseId), eq(expenses.userId, userId)))
    .returning({ id: expenses.id });
  if (!deletedRows.length) throw new NotFoundError();
}

/** Sets every unpaid expense of a card to Paid. Returns how many changed. */
export async function markCardPaid(userId: string, cardId: string): Promise<number> {
  const db = await getDb();
  const updatedRows = await db
    .update(expenses)
    .set({ status: "Paid" })
    .where(and(eq(expenses.userId, userId), eq(expenses.cardId, cardId), ne(expenses.status, "Paid")))
    .returning({ id: expenses.id });
  return updatedRows.length;
}
