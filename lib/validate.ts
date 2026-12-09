import { CATEGORIES } from "./constants";
import { newId, toNumber, toYMD } from "./format";
import type { Card, Expense } from "./types";

type Input = Record<string, unknown>;
const cleanString = (value: unknown, maxLength = 200) => String(value ?? "").trim().slice(0, maxLength);
const cleanDay = (value: unknown) => {
  const dayNumber = parseInt(String(value ?? ""));
  return dayNumber >= 1 && dayNumber <= 31 ? dayNumber : 0;
};

export function cleanCard(input: Input, id?: string): Card {
  const name = cleanString(input.name, 80);
  if (!name) throw new Error("Lagyan ng pangalan ang card.");
  return {
    id: id || cleanString(input.id, 40) || newId("c_"),
    name,
    bank: cleanString(input.bank, 60),
    last4: cleanString(input.last4, 10).replace(/\D/g, "").slice(-4),
    limit: Math.max(0, toNumber(input.limit)),
    statementDay: cleanDay(input.statementDay),
    dueDay: cleanDay(input.dueDay),
    notes: cleanString(input.notes, 500),
  };
}

export function cleanExpense(input: Input, id?: string): Expense {
  const merchant = cleanString(input.merchant, 120);
  const date = toYMD(input.date);
  const amount = Math.round(toNumber(input.amount) * 100) / 100;
  if (!merchant) throw new Error("Kulang ang merchant.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Mali ang petsa.");
  const category = (CATEGORIES as readonly string[]).includes(String(input.category)) ? String(input.category) : "Others";
  return {
    id: id || cleanString(input.id, 40) || newId("e_"),
    date,
    cardId: cleanString(input.cardId, 40),
    merchant,
    category,
    amount,
    status: input.status === "Paid" ? "Paid" : "Unpaid",
    source: cleanString(input.source, 80) || "Manual",
    notes: cleanString(input.notes, 500),
    added: cleanString(input.added, 40) || new Date().toISOString(),
  };
}
