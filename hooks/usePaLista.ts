"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Card, DataResponse, Expense } from "@/lib/types";

export type SetupState = Extract<DataResponse, { configured: false }>;

/** Loads the signed-in user's cards and expenses and wraps every write with a refresh. */
export function usePaLista() {
  const [cards, setCards] = useState<Card[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [setup, setSetup] = useState<SetupState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.data();
      if (d.configured) {
        setCards(d.cards);
        setExpenses(d.expenses);
        setSetup(null);
      } else {
        setSetup(d);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      // Session expired: go back to the login page.
      if (/sign in|pinapayagan/i.test(message)) window.location.href = "/login";
      else setSetup({ configured: false, missing: [], error: message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /** Runs a write, then reloads from the database. Throws so callers can show the error. */
  const mutate = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T> => {
      setSaving(true);
      try {
        const result = await fn();
        await refresh();
        return result;
      } finally {
        setSaving(false);
      }
    },
    [refresh],
  );

  return {
    cards,
    expenses,
    setup,
    loading,
    saving,
    refresh,
    saveCard: (c: Card, isNew: boolean) => mutate<unknown>(() => (isNew ? api.addCard(c) : api.updateCard(c))),
    deleteCard: (id: string) => mutate(() => api.deleteCard(id)),
    saveExpense: (e: Expense, isNew: boolean) => mutate<unknown>(() => (isNew ? api.addExpenses([e]) : api.updateExpense(e))),
    addExpenses: (rows: Partial<Expense>[], newCard?: Partial<Card>) => mutate(() => api.addExpenses(rows, newCard)),
    deleteExpense: (id: string) => mutate(() => api.deleteExpense(id)),
    markPaid: (cardId: string) => mutate(() => api.markPaid(cardId)),
  };
}
