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
      const dataResponse = await api.data();
      if (dataResponse.configured) {
        setCards(dataResponse.cards);
        setExpenses(dataResponse.expenses);
        setSetup(null);
      } else {
        setSetup(dataResponse);
      }
    } catch (caughtError) {
      const errorMessage = caughtError instanceof Error ? caughtError.message : String(caughtError);
      // Session expired: go back to the login page.
      if (/sign in|pinapayagan/i.test(errorMessage)) window.location.href = "/login";
      else setSetup({ configured: false, missing: [], error: errorMessage });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /** Runs a write, then reloads from the database. Throws so callers can show the error. */
  const mutate = useCallback(
    async <T,>(mutation: () => Promise<T>): Promise<T> => {
      setSaving(true);
      try {
        const result = await mutation();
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
    saveCard: (card: Card, isNewCard: boolean) =>
      mutate<unknown>(() => (isNewCard ? api.addCard(card) : api.updateCard(card))),
    deleteCard: (cardId: string) => mutate(() => api.deleteCard(cardId)),
    saveExpense: (expense: Expense, isNewExpense: boolean) =>
      mutate<unknown>(() => (isNewExpense ? api.addExpenses([expense]) : api.updateExpense(expense))),
    addExpenses: (expenses: Partial<Expense>[], newCard?: Partial<Card>) => mutate(() => api.addExpenses(expenses, newCard)),
    deleteExpense: (expenseId: string) => mutate(() => api.deleteExpense(expenseId)),
    markPaid: (cardId: string) => mutate(() => api.markPaid(cardId)),
  };
}
