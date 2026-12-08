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

export function Dashboard({ user }: { user: SessionUser }) {
  const pl = usePaLista();
  const toast = useToast();
  const confirm = useConfirm();

  const [filters, setFilters] = useState<Filters>({ month: monthKey(today()), card: "all", category: "all", query: "" });
  const [expenseDlg, setExpenseDlg] = useState<{ open: boolean; expense: Expense | null }>({ open: false, expense: null });
  const [cardDlg, setCardDlg] = useState<{ open: boolean; card: Card | null }>({ open: false, card: null });
  const [soaDlg, setSoaDlg] = useState<{ open: boolean; files: File[] }>({ open: false, files: [] });

  // Pasting a screenshot on the dashboard (no dialog open) opens the upload with it.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (document.querySelector("dialog[open]")) return; // an open dialog handles its own paste
      const images = imagesFromDataTransfer(e.clipboardData);
      if (!images.length || pl.setup) return;
      e.preventDefault();
      setSoaDlg({ open: true, files: images });
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [pl.setup]);

  const ready = !pl.setup && !pl.loading;
  const connected = !pl.setup;
  const updateFilters = (next: Partial<Filters>) => setFilters((f) => ({ ...f, ...next }));

  const months = useMemo(() => {
    const set = new Set(pl.expenses.map((e) => e.date.slice(0, 7)).filter(Boolean));
    set.add(monthKey(today()));
    return [...set].sort().reverse();
  }, [pl.expenses]);

  const visible = useMemo(() => filterExpenses(pl.expenses, pl.cards, filters), [pl.expenses, pl.cards, filters]);
  const tallyMonth = filters.month === "all" ? monthKey(today()) : filters.month;
  const totals = useMemo(() => categoryTotals(pl.expenses, tallyMonth, filters.card), [pl.expenses, tallyMonth, filters.card]);
  const selected = pl.cards.find((c) => c.id === filters.card);
  const bookTitle = `Lista – ${filters.month === "all" ? "Lahat" : MONTHS[+filters.month.slice(5) - 1]}${selected ? ` · ${selected.name || selected.bank}` : ""}`;

  const needDb = () => {
    if (connected) return false;
    toast("I-connect muna ang Neon database.");
    return true;
  };

  const report = (err: unknown) => toast(err instanceof Error ? err.message : String(err), 6000);

  async function markPaid(card: Card) {
    const { balance } = cardStats(card, pl.expenses);
    if (!(await confirm(`Markahang bayad na ang lahat ng ${peso(balance, true)} sa ${cardLabel(card)}? Magiging “Paid” ang bawat linya.`, "Bayad na"))) return;
    try {
      await pl.markPaid(card.id);
      toast(`Ayos! Bayad na lahat sa ${cardLabel(card)}.`);
    } catch (err) {
      report(err);
    }
  }

  async function deleteExpense(e: Expense) {
    setExpenseDlg({ open: false, expense: null });
    if (!(await confirm(`Burahin ang “${e.merchant}” (${peso(e.amount, true)})? Hindi na ito maibabalik.`, "Burahin"))) return;
    try {
      await pl.deleteExpense(e.id);
      toast("Nabura na.");
    } catch (err) {
      report(err);
    }
  }

  async function deleteCard(c: Card) {
    setCardDlg({ open: false, card: null });
    const n = pl.expenses.filter((e) => e.cardId === c.id).length;
    const extra = n ? ` Mananatili ang ${n} linyang gastos nito pero lalabas na “Walang card”.` : "";
    if (!(await confirm(`Burahin ang ${cardLabel(c)}?${extra}`, "Burahin"))) return;
    try {
      if (filters.card === c.id) updateFilters({ card: "all" });
      await pl.deleteCard(c.id);
      toast("Nabura ang card.");
    } catch (err) {
      report(err);
    }
  }

  return (
    <>
      <Header
        connection={pl.loading ? "loading" : connected ? "ok" : "error"}
        user={user}
        statusLabel={pl.loading ? "Kinukuha ang lista…" : connected ? `${pl.expenses.length} linya · ${pl.cards.length} card` : "Hindi konektado"}
        busy={pl.saving}
        onRefresh={pl.refresh}
        onUpload={() => !needDb() && setSoaDlg({ open: true, files: [] })}
        onAdd={() => !needDb() && setExpenseDlg({ open: true, expense: null })}
      />

      {pl.setup && <SetupNotice setup={pl.setup} />}

      <main className={ready || pl.loading ? "" : "opacity-60"}>
        <Overview cards={pl.cards} expenses={pl.expenses} />

        <CardGrid
          cards={pl.cards}
          expenses={pl.expenses}
          selectedCard={filters.card}
          onView={(c) => updateFilters(filters.card === c.id ? { card: "all" } : { card: c.id, month: "all" })}
          onMarkPaid={markPaid}
          onEdit={(c) => setCardDlg({ open: true, card: c })}
          onAdd={() => !needDb() && setCardDlg({ open: true, card: null })}
        />

        <section className="mx-auto mb-16 grid max-w-[1240px] grid-cols-1 items-start gap-6 px-[max(4vw,16px)] lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <SectionHeading title="Ang lista" />
            <ExpenseFilters filters={filters} months={months} cards={pl.cards} onChange={updateFilters} />
            <Kuwaderno
              title={bookTitle}
              expenses={visible}
              cards={pl.cards}
              hasAny={pl.expenses.length > 0}
              onSelect={(e) => setExpenseDlg({ open: true, expense: e })}
            />
          </div>
          <aside className="flex flex-col gap-4 lg:mt-[86px]">
            <UploadTile onOpen={(files) => !needDb() && setSoaDlg({ open: true, files: files ?? [] })} />
            <CategoryTally month={tallyMonth} totals={totals} />
          </aside>
        </section>
      </main>

      <ExpenseFormDialog
        open={expenseDlg.open}
        expense={expenseDlg.expense}
        cards={pl.cards}
        defaultCardId={selected?.id ?? pl.cards[0]?.id ?? ""}
        saving={pl.saving}
        onClose={() => setExpenseDlg({ open: false, expense: null })}
        onSave={async (e, isNew) => {
          await pl.saveExpense(e, isNew);
          toast(isNew ? "Nailista na!" : "Na-update na.");
        }}
        onDelete={deleteExpense}
      />

      <CardFormDialog
        open={cardDlg.open}
        card={cardDlg.card}
        saving={pl.saving}
        onClose={() => setCardDlg({ open: false, card: null })}
        onSave={async (c, isNew) => {
          await pl.saveCard(c, isNew);
          toast("Na-save ang card.");
        }}
        onDelete={deleteCard}
      />

      <SoaUploadDialog
        open={soaDlg.open}
        initialFiles={soaDlg.files}
        cards={pl.cards}
        expenses={pl.expenses}
        saving={pl.saving}
        onClose={() => setSoaDlg({ open: false, files: [] })}
        onSave={async ({ expenses, newCard }) => {
          const r = await pl.addExpenses(expenses, newCard);
          return r.cardId;
        }}
        onSaved={(cardId, monthsAdded) => {
          updateFilters({ card: cardId ?? "all", month: monthsAdded.length === 1 ? monthsAdded[0] : "all", category: "all", query: "" });
          toast("Nailista na ang mga transaction!", 4500);
        }}
      />
    </>
  );
}
