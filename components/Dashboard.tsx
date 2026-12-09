"use client";

import { useEffect, useMemo, useState } from "react";
import { usePaLista } from "@/hooks/usePaLista";
import { imagesFromDataTransfer } from "@/lib/clipboard";
import { MONTHS } from "@/lib/constants";
import { monthKey, peso, today } from "@/lib/format";
import { cardLabel, cardStats, categoryTotals, filterExpenses } from "@/lib/money";
import type { Card, Expense, ExpenseFilters as Filters, SessionUser } from "@/lib/types";
import { CardFormDialog } from "./CardFormDialog";
import { CardGrid } from "./CardGrid";
import { CategoryTally } from "./CategoryTally";
import { ExpenseFilters } from "./ExpenseFilters";
import { ExpenseFormDialog } from "./ExpenseFormDialog";
import { Header } from "./Header";
import { Kuwaderno } from "./Kuwaderno";
import { Overview } from "./Overview";
import { SectionHeading } from "./SectionHeading";
import { SetupNotice } from "./SetupNotice";
import { SoaUploadDialog } from "./soa/SoaUploadDialog";
import { UploadTile } from "./UploadTile";
import { useConfirm } from "./ui/Confirm";
import { useToast } from "./ui/Toast";

/** Composes the main expense-tracking screen and connects its UI to application data. */
export function Dashboard({ user }: { user: SessionUser }) {
  const paLista = usePaLista();
  const toast = useToast();
  const confirm = useConfirm();

  const [filters, setFilters] = useState<Filters>({ month: monthKey(today()), card: "all", category: "all", query: "" });
  const [expenseDialogState, setExpenseDialogState] = useState<{ open: boolean; expense: Expense | null }>({ open: false, expense: null });
  const [cardDialogState, setCardDialogState] = useState<{ open: boolean; card: Card | null }>({ open: false, card: null });
  const [soaDialogState, setSoaDialogState] = useState<{ open: boolean; files: File[] }>({ open: false, files: [] });

  // Pasting a screenshot on the dashboard (no dialog open) opens the upload with it.
  useEffect(() => {
    /** Opens the SOA uploader for pasted screenshots when no dialog is active. */
    const onPaste = (pasteEvent: ClipboardEvent) => {
      if (document.querySelector("dialog[open]")) return; // an open dialog handles its own paste
      const images = imagesFromDataTransfer(pasteEvent.clipboardData);
      if (!images.length || paLista.setup) return;
      pasteEvent.preventDefault();
      setSoaDialogState({ open: true, files: images });
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [paLista.setup]);

  const ready = !paLista.setup && !paLista.loading;
  const connected = !paLista.setup;
  /** Merges partial filter updates without discarding the other active filters. */
  const updateFilters = (filterChanges: Partial<Filters>) =>
    setFilters((currentFilters) => ({ ...currentFilters, ...filterChanges }));

  const months = useMemo(() => {
    const expenseMonths = new Set(paLista.expenses.map((expense) => expense.date.slice(0, 7)).filter(Boolean));
    expenseMonths.add(monthKey(today()));
    return [...expenseMonths].sort().reverse();
  }, [paLista.expenses]);

  const visibleExpenses = useMemo(
    () => filterExpenses(paLista.expenses, paLista.cards, filters),
    [paLista.expenses, paLista.cards, filters],
  );
  const tallyMonth = filters.month === "all" ? monthKey(today()) : filters.month;
  const categoryTotalsForMonth = useMemo(
    () => categoryTotals(paLista.expenses, tallyMonth, filters.card),
    [paLista.expenses, tallyMonth, filters.card],
  );
  const selectedCard = paLista.cards.find((card) => card.id === filters.card);
  const bookTitle = `Lista – ${filters.month === "all" ? "Lahat" : MONTHS[+filters.month.slice(5) - 1]}${selectedCard ? ` · ${selectedCard.name || selectedCard.bank}` : ""}`;

  /** Notifies the user when database-backed actions are unavailable and returns that status. */
  const isDatabaseUnavailable = () => {
    if (connected) return false;
    toast("I-connect muna ang Neon database.");
    return true;
  };

  /** Displays an operation error through the dashboard toast notification. */
  const reportError = (error: unknown) => toast(error instanceof Error ? error.message : String(error), 6000);

  /** Confirms and marks every expense on a card as paid, then reports the result. */
  async function markPaid(card: Card) {
    const { balance } = cardStats(card, paLista.expenses);
    if (!(await confirm(`Markahang bayad na ang lahat ng ${peso(balance, true)} sa ${cardLabel(card)}? Magiging “Paid” ang bawat linya.`, "Bayad na"))) return;
    try {
      await paLista.markPaid(card.id);
      toast(`Ayos! Bayad na lahat sa ${cardLabel(card)}.`);
    } catch (error) {
      reportError(error);
    }
  }

  /** Closes the editor, confirms deletion, and removes one expense from storage. */
  async function deleteExpense(expense: Expense) {
    setExpenseDialogState({ open: false, expense: null });
    if (!(await confirm(`Burahin ang “${expense.merchant}” (${peso(expense.amount, true)})? Hindi na ito maibabalik.`, "Burahin"))) return;
    try {
      await paLista.deleteExpense(expense.id);
      toast("Nabura na.");
    } catch (error) {
      reportError(error);
    }
  }

  /** Confirms card deletion and removes the card while preserving its expenses. */
  async function deleteCard(card: Card) {
    setCardDialogState({ open: false, card: null });
    const relatedExpensesCount = paLista.expenses.filter((expense) => expense.cardId === card.id).length;
    const extraMessage = relatedExpensesCount
      ? ` Mananatili ang ${relatedExpensesCount} linyang gastos nito pero lalabas na “Walang card”.`
      : "";
    if (!(await confirm(`Burahin ang ${cardLabel(card)}?${extraMessage}`, "Burahin"))) return;
    try {
      if (filters.card === card.id) updateFilters({ card: "all" });
      await paLista.deleteCard(card.id);
      toast("Nabura ang card.");
    } catch (error) {
      reportError(error);
    }
  }

  return (
    <>
      <Header
        connection={paLista.loading ? "loading" : connected ? "ok" : "error"}
        user={user}
        statusLabel={paLista.loading ? "Kinukuha ang lista…" : connected ? `${paLista.expenses.length} linya · ${paLista.cards.length} card` : "Hindi konektado"}
        isBusy={paLista.saving}
        onRefresh={paLista.refresh}
        onUpload={() => !isDatabaseUnavailable() && setSoaDialogState({ open: true, files: [] })}
        onAdd={() => !isDatabaseUnavailable() && setExpenseDialogState({ open: true, expense: null })}
      />

      {paLista.setup && <SetupNotice setup={paLista.setup} />}

      <main className={ready || paLista.loading ? "" : "opacity-60"}>
        <Overview cards={paLista.cards} expenses={paLista.expenses} />

        <CardGrid
          cards={paLista.cards}
          expenses={paLista.expenses}
          selectedCard={filters.card}
          onView={(card) => updateFilters(filters.card === card.id ? { card: "all" } : { card: card.id, month: "all" })}
          onMarkPaid={markPaid}
          onEdit={(card) => setCardDialogState({ open: true, card })}
          onAdd={() => !isDatabaseUnavailable() && setCardDialogState({ open: true, card: null })}
        />

        <section className="mx-auto mb-16 grid max-w-[1240px] grid-cols-1 items-start gap-6 px-[max(4vw,16px)] lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <SectionHeading title="Ang lista" />
            <ExpenseFilters filters={filters} months={months} cards={paLista.cards} onChange={updateFilters} />
            <Kuwaderno
              title={bookTitle}
              expenses={visibleExpenses}
              cards={paLista.cards}
              hasAny={paLista.expenses.length > 0}
              onSelect={(expense) => setExpenseDialogState({ open: true, expense })}
            />
          </div>
          <aside className="flex flex-col gap-4 lg:mt-[86px]">
            <UploadTile onOpen={(files) => !isDatabaseUnavailable() && setSoaDialogState({ open: true, files: files ?? [] })} />
            <CategoryTally month={tallyMonth} totals={categoryTotalsForMonth} />
          </aside>
        </section>
      </main>

      <ExpenseFormDialog
        open={expenseDialogState.open}
        expense={expenseDialogState.expense}
        cards={paLista.cards}
        defaultCardId={selectedCard?.id ?? paLista.cards[0]?.id ?? ""}
        saving={paLista.saving}
        onClose={() => setExpenseDialogState({ open: false, expense: null })}
        onSave={async (expenseToSave, isNewExpense) => {
          await paLista.saveExpense(expenseToSave, isNewExpense);
          toast(isNewExpense ? "Nailista na!" : "Na-update na.");
        }}
        onDelete={deleteExpense}
      />

      <CardFormDialog
        open={cardDialogState.open}
        card={cardDialogState.card}
        saving={paLista.saving}
        onClose={() => setCardDialogState({ open: false, card: null })}
        onSave={async (cardToSave, isNewCard) => {
          await paLista.saveCard(cardToSave, isNewCard);
          toast("Na-save ang card.");
        }}
        onDelete={deleteCard}
      />

      <SoaUploadDialog
        open={soaDialogState.open}
        initialFiles={soaDialogState.files}
        cards={paLista.cards}
        expenses={paLista.expenses}
        saving={paLista.saving}
        onClose={() => setSoaDialogState({ open: false, files: [] })}
        onSave={async ({ expenses: expensesToSave, newCard }) => {
          const saveResult = await paLista.addExpenses(expensesToSave, newCard);
          return saveResult.cardId;
        }}
        onSaved={(cardId, monthsAdded) => {
          updateFilters({ card: cardId ?? "all", month: monthsAdded.length === 1 ? monthsAdded[0] : "all", category: "all", query: "" });
          toast("Nailista na ang mga transaction!", 4500);
        }}
      />
    </>
  );
}
