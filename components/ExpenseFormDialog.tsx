"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CATEGORIES } from "@/lib/constants";
import { newId, today, ymd } from "@/lib/format";
import { cardHint } from "@/lib/money";
import type { Card, Expense } from "@/lib/types";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { Dropdown } from "./ui/Dropdown";
import { Field, FormError, Hint, Input, Textarea } from "./ui/Field";

interface Props {
  open: boolean;
  expense: Expense | null; // null = new
  cards: Card[];
  defaultCardId: string;
  saving: boolean;
  onClose: () => void;
  onSave: (expenseToSave: Expense, isNewExpense: boolean) => Promise<void>;
  onDelete: (expenseToDelete: Expense) => void;
}

/** Creates an empty expense record initialized with today's date and the selected card. */
const createBlankExpense = (cardId: string): Expense => ({
  id: "",
  date: ymd(today()),
  cardId,
  merchant: "",
  category: "Others",
  amount: 0,
  status: "Unpaid",
  source: "Manual",
  notes: "",
  added: "",
});

/** Renders the expense editor and sends validated changes to its parent callbacks. */
export function ExpenseFormDialog({ open, expense, cards, defaultCardId, saving, onClose, onSave, onDelete }: Props) {
  const [expenseForm, setExpenseForm] = useState<Expense>(createBlankExpense(defaultCardId));
  const [amountInput, setAmountInput] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    const currentExpense = expense ?? createBlankExpense(defaultCardId);
    setExpenseForm(currentExpense);
    setAmountInput(expense ? String(expense.amount) : "");
    setErrorMessage("");
  }, [open, expense, defaultCardId]);

  /** Updates one typed expense field while preserving the other form values. */
  const updateFormField = <K extends keyof Expense>(fieldName: K, value: Expense[K]) =>
    setExpenseForm((currentForm) => ({ ...currentForm, [fieldName]: value }));

  /** Validates and saves the expense, showing any save error in the dialog. */
  async function handleSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    const parsedAmount = parseFloat(amountInput);
    if (!expenseForm.merchant.trim() || isNaN(parsedAmount)) return setErrorMessage("Kulang pa: merchant at halaga.");
    try {
      await onSave(
        {
          ...expenseForm,
          merchant: expenseForm.merchant.trim(),
          amount: parsedAmount,
          id: expenseForm.id || newId("e_"),
        },
        !expense,
      );
      onClose();
    } catch (caughtError) {
      setErrorMessage(caughtError instanceof Error ? caughtError.message : String(caughtError));
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={expense ? "I-edit" : "Ilista"}
      footer={
        <>
          {expense ? (
            <Button variant="danger" onClick={() => onDelete(expense)} disabled={saving}>
              Burahin
            </Button>
          ) : (
            <span />
          )}
          <Button variant="dark" type="submit" form="expense-form" disabled={saving}>
            {saving ? "Sine-save…" : "I-save"}
          </Button>
        </>
      }
    >
      <form id="expense-form" onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Petsa">
            <Input type="date" required value={expenseForm.date} onChange={(event) => updateFormField("date", event.target.value)} />
          </Field>
          <Field label="Halaga (₱)">
            <Input type="number" step="0.01" inputMode="decimal" required placeholder="0.00" value={amountInput} onChange={(event) => setAmountInput(event.target.value)} />
          </Field>
        </div>
        <Field label="Merchant / saan">
          <Input required placeholder="hal. Puregold" value={expenseForm.merchant} onChange={(event) => updateFormField("merchant", event.target.value)} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Card">
            <Dropdown
              ariaLabel="Card"
              value={expenseForm.cardId}
              onChange={(cardId) => updateFormField("cardId", cardId)}
              options={[
                ...cards.map((card) => ({ value: card.id, label: card.name || card.bank || "Card", hint: cardHint(card) })),
                { value: "", label: "Walang card / cash" },
              ]}
            />
          </Field>
          <Field label="Category">
            <Dropdown ariaLabel="Category" value={expenseForm.category} onChange={(category) => updateFormField("category", category)} options={CATEGORIES.map((category) => ({ value: category, label: category }))} />
          </Field>
        </div>
        <Field label="Status" className="sm:w-1/2">
          <Dropdown
            ariaLabel="Status"
            value={expenseForm.status}
            onChange={(status) => updateFormField("status", status === "Paid" ? "Paid" : "Unpaid")}
            options={[
              { value: "Unpaid", label: "Unpaid", hint: "Kasama sa utang" },
              { value: "Paid", label: "Paid", hint: "Bayad na" },
            ]}
          />
        </Field>
        <Field label="Notes">
          <Textarea placeholder="Opsyonal" value={expenseForm.notes} onChange={(event) => updateFormField("notes", event.target.value)} />
        </Field>
        <Hint>Gumamit ng minus (−) para sa payment o refund.</Hint>
        <FormError>{errorMessage}</FormError>
      </form>
    </Dialog>
  );
}
