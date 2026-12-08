import { CATEGORIES } from "./constants";
import { newId, toNumber, toYMD } from "./format";
import type { Card, Expense } from "./types";

type Input = Record<string, unknown>;
const s = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
const day = (v: unknown) => {
  const n = parseInt(String(v ?? ""));
  return n >= 1 && n <= 31 ? n : 0;
};

export function cleanCard(input: Input, id?: string): Card {
  const name = s(input.name, 80);
  if (!name) throw new Error("Lagyan ng pangalan ang card.");
  return {
    id: id || s(input.id, 40) || newId("c_"),
    name,
    bank: s(input.bank, 60),
    last4: s(input.last4, 10).replace(/\D/g, "").slice(-4),
    limit: Math.max(0, toNumber(input.limit)),
    statementDay: day(input.statementDay),
    dueDay: day(input.dueDay),
    notes: s(input.notes, 500),
  };
}

export function cleanExpense(input: Input, id?: string): Expense {
  const merchant = s(input.merchant, 120);
  const date = toYMD(input.date);
  const amount = Math.round(toNumber(input.amount) * 100) / 100;
  if (!merchant) throw new Error("Kulang ang merchant.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Mali ang petsa.");
  const category = (CATEGORIES as readonly string[]).includes(String(input.category)) ? String(input.category) : "Others";
  return {
    id: id || s(input.id, 40) || newId("e_"),
    date,
    cardId: s(input.cardId, 40),
    merchant,
    category,
    amount,
    status: input.status === "Paid" ? "Paid" : "Unpaid",
    source: s(input.source, 80) || "Manual",
    notes: s(input.notes, 500),
    added: s(input.added, 40) || new Date().toISOString(),
  };
}
