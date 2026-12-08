export type ExpenseStatus = "Unpaid" | "Paid";

export interface Card {
  id: string;
  name: string;
  bank: string;
  last4: string;
  limit: number;
  statementDay: number;
  dueDay: number;
  notes: string;
}

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD
  cardId: string;
  merchant: string;
  category: string;
  amount: number; // positive = charge, negative = payment/refund
  status: ExpenseStatus;
  source: string;
  notes: string;
  added: string; // ISO timestamp (when it was listed)
}

export interface SessionUser {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export type DataResponse =
  | { configured: true; cards: Card[]; expenses: Expense[] }
  | { configured: false; missing: string[]; error?: string };

export type SoaTxType = "charge" | "payment" | "credit" | "fee" | "interest";

export interface SoaMeta {
  bank: string | null;
  cardName: string | null;
  last4: string | null;
  statementDate: string | null;
  dueDate: string | null;
  totalDue: number | null;
  minimumDue: number | null;
  creditLimit: number | null;
}

export interface SoaTransaction {
  date: string;
  description: string;
  amount: number;
  type: SoaTxType;
  category: string;
}

export interface SoaResult {
  meta: SoaMeta;
  transactions: SoaTransaction[];
}

export interface ReviewRow extends SoaTransaction {
  key: number;
  include: boolean;
  duplicate: boolean;
}

export interface ExpenseFilters {
  month: string; // YYYY-MM or "all"
  card: string; // card id, "all" or "none"
  category: string; // category or "all"
  query: string;
}
