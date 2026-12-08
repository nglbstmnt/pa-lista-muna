"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CATEGORIES } from "@/lib/constants";
import { newId, today, ymd } from "@/lib/format";
import { cardLabel } from "@/lib/money";
import type { Card, Expense } from "@/lib/types";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { Field, FormError, Hint, Input, Select, Textarea } from "./ui/Field";

interface Props {
  open: boolean;
  expense: Expense | null; // null = new
  cards: Card[];
  defaultCardId: string;
  saving: boolean;
  onClose: () => void;
  onSave: (e: Expense, isNew: boolean) => Promise<void>;
  onDelete: (e: Expense) => void;
}

const blank = (cardId: string): Expense => ({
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

export function ExpenseFormDialog({ open, expense, cards, defaultCardId, saving, onClose, onSave, onDelete }: Props) {
  const [form, setForm] = useState<Expense>(blank(defaultCardId));
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const e = expense ?? blank(defaultCardId);
    setForm(e);
    setAmount(expense ? String(expense.amount) : "");
    setError("");
  }, [open, expense, defaultCardId]);

  const set = <K extends keyof Expense>(k: K, v: Expense[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const n = parseFloat(amount);
    if (!form.merchant.trim() || isNaN(n)) return setError("Kulang pa: merchant at halaga.");
    try {
      await onSave({ ...form, merchant: form.merchant.trim(), amount: n, id: form.id || newId("e_") }, !expense);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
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
      <form id="expense-form" onSubmit={submit} className="flex flex-col gap-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Petsa">
            <Input type="date" required value={form.date} onChange={(e) => set("date", e.target.value)} />
          </Field>
          <Field label="Halaga (₱)">
            <Input type="number" step="0.01" inputMode="decimal" required placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
        </div>
        <Field label="Merchant / saan">
          <Input required placeholder="hal. Puregold" value={form.merchant} onChange={(e) => set("merchant", e.target.value)} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Card">
            <Select value={form.cardId} onChange={(e) => set("cardId", e.target.value)}>
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {cardLabel(c)}
                </option>
              ))}
              <option value="">Walang card / cash</option>
            </Select>
          </Field>
          <Field label="Category">
            <Select value={form.category} onChange={(e) => set("category", e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Status" className="sm:w-1/2">
          <Select value={form.status} onChange={(e) => set("status", e.target.value === "Paid" ? "Paid" : "Unpaid")}>
            <option value="Unpaid">Unpaid</option>
            <option value="Paid">Paid</option>
          </Select>
        </Field>
        <Field label="Notes">
          <Textarea placeholder="Opsyonal" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
        <Hint>Gumamit ng minus (−) para sa payment o refund.</Hint>
        <FormError>{error}</FormError>
      </form>
    </Dialog>
  );
}
