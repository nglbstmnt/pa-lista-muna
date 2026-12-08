"use client";

import { useEffect, useState, type FormEvent } from "react";
import { newId } from "@/lib/format";
import type { Card } from "@/lib/types";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { Field, FormError, Input, Textarea } from "./ui/Field";

interface Props {
  open: boolean;
  card: Card | null; // null = new
  saving: boolean;
  onClose: () => void;
  onSave: (c: Card, isNew: boolean) => Promise<void>;
  onDelete: (c: Card) => void;
}

type FormState = Record<"name" | "bank" | "last4" | "limit" | "statementDay" | "dueDay" | "notes", string>;

const toForm = (c: Card | null): FormState => ({
  name: c?.name ?? "",
  bank: c?.bank ?? "",
  last4: c?.last4 ?? "",
  limit: c?.limit ? String(c.limit) : "",
  statementDay: c?.statementDay ? String(c.statementDay) : "",
  dueDay: c?.dueDay ? String(c.dueDay) : "",
  notes: c?.notes ?? "",
});

export function CardFormDialog({ open, card, saving, onClose, onSave, onDelete }: Props) {
  const [f, setF] = useState<FormState>(toForm(null));
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setF(toForm(card));
      setError("");
    }
  }, [open, card]);

  const bind = (k: keyof FormState) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value })) });

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (!f.name.trim()) return setError("Lagyan ng pangalan ang card.");
    const next: Card = {
      id: card?.id || newId("c_"),
      name: f.name.trim(),
      bank: f.bank.trim(),
      last4: f.last4.replace(/\D/g, "").slice(-4),
      limit: parseFloat(f.limit) || 0,
      statementDay: parseInt(f.statementDay) || 0,
      dueDay: parseInt(f.dueDay) || 0,
      notes: f.notes.trim(),
    };
    try {
      await onSave(next, !card);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={card ? "I-edit ang card" : "Bagong card"}
      footer={
        <>
          {card ? (
            <Button variant="danger" onClick={() => onDelete(card)} disabled={saving}>
              Burahin ang card
            </Button>
          ) : (
            <span />
          )}
          <Button variant="dark" type="submit" form="card-form" disabled={saving}>
            {saving ? "Sine-save…" : "I-save"}
          </Button>
        </>
      }
    >
      <form id="card-form" onSubmit={submit} className="flex flex-col gap-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Pangalan ng card">
            <Input required placeholder="hal. BPI Gold" {...bind("name")} />
          </Field>
          <Field label="Bangko">
            <Input placeholder="hal. BPI" {...bind("bank")} />
          </Field>
          <Field label="Huling 4 na digit">
            <Input maxLength={4} inputMode="numeric" pattern="[0-9]{4}" placeholder="4821" {...bind("last4")} />
          </Field>
          <Field label="Credit limit (₱)">
            <Input type="number" step="0.01" inputMode="decimal" placeholder="50000" {...bind("limit")} />
          </Field>
          <Field label="Statement day (1–31)">
            <Input type="number" min={1} max={31} inputMode="numeric" {...bind("statementDay")} />
          </Field>
          <Field label="Due day (1–31)">
            <Input type="number" min={1} max={31} inputMode="numeric" {...bind("dueDay")} />
          </Field>
        </div>
        <Field label="Notes">
          <Textarea placeholder="Opsyonal" {...bind("notes")} />
        </Field>
        <FormError>{error}</FormError>
      </form>
    </Dialog>
  );
}
