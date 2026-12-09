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
  onSave: (cardToSave: Card, isNewCard: boolean) => Promise<void>;
  onDelete: (cardToDelete: Card) => void;
}

type CardFormValues = Record<"name" | "bank" | "last4" | "limit" | "statementDay" | "dueDay" | "notes", string>;

/** Builds editable string values from a card, or blank defaults for a new card form. */
const createFormValues = (card: Card | null): CardFormValues => ({
  name: card?.name ?? "",
  bank: card?.bank ?? "",
  last4: card?.last4 ?? "",
  limit: card?.limit ? String(card.limit) : "",
  statementDay: card?.statementDay ? String(card.statementDay) : "",
  dueDay: card?.dueDay ? String(card.dueDay) : "",
  notes: card?.notes ?? "",
});

/** Renders the card editor and submits validated card data through its parent callbacks. */
export function CardFormDialog({ open: isOpen, card, saving: isSaving, onClose, onSave, onDelete }: Props) {
  const [formValues, setFormValues] = useState<CardFormValues>(createFormValues(null));
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (isOpen) {
      setFormValues(createFormValues(card));
      setErrorMessage("");
    }
  }, [isOpen, card]);

  /** Returns controlled input props for one form field, used by the card editor inputs. */
  const getFormFieldProps = (fieldName: keyof CardFormValues) => ({
    value: formValues[fieldName],
    onChange: (changeEvent: { target: { value: string } }) =>
      setFormValues((currentFormValues) => ({ ...currentFormValues, [fieldName]: changeEvent.target.value })),
  });

  /** Validates and saves the card, showing an error in the dialog if saving fails. */
  async function handleSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    if (!formValues.name.trim()) return setErrorMessage("Lagyan ng pangalan ang card.");
    const cardToSave: Card = {
      id: card?.id || newId("c_"),
      name: formValues.name.trim(),
      bank: formValues.bank.trim(),
      last4: formValues.last4.replace(/\D/g, "").slice(-4),
      limit: parseFloat(formValues.limit) || 0,
      statementDay: parseInt(formValues.statementDay) || 0,
      dueDay: parseInt(formValues.dueDay) || 0,
      notes: formValues.notes.trim(),
    };
    try {
      await onSave(cardToSave, !card);
      onClose();
    } catch (caughtError) {
      setErrorMessage(caughtError instanceof Error ? caughtError.message : String(caughtError));
    }
  }

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title={card ? "I-edit ang card" : "Bagong card"}
      footer={
        <>
          {card ? (
            <Button variant="danger" onClick={() => onDelete(card)} disabled={isSaving}>
              Burahin ang card
            </Button>
          ) : (
            <span />
          )}
          <Button variant="dark" type="submit" form="card-form" disabled={isSaving}>
            {isSaving ? "Sine-save…" : "I-save"}
          </Button>
        </>
      }
    >
      <form id="card-form" onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Pangalan ng card">
            <Input required placeholder="hal. BPI Gold" {...getFormFieldProps("name")} />
          </Field>
          <Field label="Bangko">
            <Input placeholder="hal. BPI" {...getFormFieldProps("bank")} />
          </Field>
          <Field label="Huling 4 na digit">
            <Input maxLength={4} inputMode="numeric" pattern="[0-9]{4}" placeholder="4821" {...getFormFieldProps("last4")} />
          </Field>
          <Field label="Credit limit (₱)">
            <Input type="number" step="0.01" inputMode="decimal" placeholder="50000" {...getFormFieldProps("limit")} />
          </Field>
          <Field label="Statement day (1–31)">
            <Input type="number" min={1} max={31} inputMode="numeric" {...getFormFieldProps("statementDay")} />
          </Field>
          <Field label="Due day (1–31)">
            <Input type="number" min={1} max={31} inputMode="numeric" {...getFormFieldProps("dueDay")} />
          </Field>
        </div>
        <Field label="Notes">
          <Textarea placeholder="Opsyonal" {...getFormFieldProps("notes")} />
        </Field>
        <FormError>{errorMessage}</FormError>
      </form>
    </Dialog>
  );
}
