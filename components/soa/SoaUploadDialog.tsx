"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { peso, toYMD, parseLocal } from "@/lib/format";
import { cardLabel } from "@/lib/money";
import { PdfPasswordError, chunkPages, fileToBase64, openPdf, pdfToImages, pdfToText } from "@/lib/pdf";
import type { Card, Expense, ReviewRow, SoaMeta, SoaTransaction } from "@/lib/types";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Field, FormError, Hint, Select } from "../ui/Field";
import { Progress } from "../ui/Spinner";
import { Dropzone } from "./Dropzone";
import { PasswordPrompt } from "./PasswordPrompt";
import { SoaReviewTable } from "./SoaReviewTable";
import { SoaSummary } from "./SoaSummary";

type Stage =
  | { kind: "pick" }
  | { kind: "working"; title: string; detail?: string }
  | { kind: "password"; wrong: boolean }
  | { kind: "review" }
  | { kind: "error"; message: string };

export interface SoaSaveRequest {
  expenses: Partial<Expense>[];
  cardId?: string;
  newCard?: Partial<Card>;
}

interface Props {
  open: boolean;
  initialFile: File | null;
  cards: Card[];
  expenses: Expense[];
  saving: boolean;
  onClose: () => void;
  onSave: (req: SoaSaveRequest) => Promise<string | undefined>;
  onSaved: (cardId: string | undefined, months: string[]) => void;
}

const NEW = "__new";
const emptyMeta: SoaMeta = { bank: null, cardName: null, last4: null, statementDate: null, dueDate: null, totalDue: null, minimumDue: null, creditLimit: null };

function cardFromMeta(m: SoaMeta): Partial<Card> {
  const sd = parseLocal(m.statementDate ?? "");
  const dd = parseLocal(m.dueDate ?? "");
  return {
    name: m.cardName || `${m.bank || "Card"}${m.last4 ? ` ${m.last4}` : ""}`,
    bank: m.bank ?? "",
    last4: m.last4 ?? "",
    limit: m.creditLimit ?? 0,
    statementDay: sd ? sd.getDate() : 0,
    dueDay: dd ? dd.getDate() : 0,
    notes: "Galing sa SOA",
  };
}

/** Upload → (password) → Claude reads it → review & edit → save. */
export function SoaUploadDialog({ open, initialFile, cards, expenses, saving, onClose, onSave, onSaved }: Props) {
  const [stage, setStage] = useState<Stage>({ kind: "pick" });
  const [meta, setMeta] = useState<SoaMeta>(emptyMeta);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [target, setTarget] = useState<string>(NEW);
  const [saveError, setSaveError] = useState("");
  const run = useRef(0);
  const file = useRef<File | null>(null);
  const buffer = useRef<ArrayBuffer | null>(null);

  const isDupe = (r: SoaTransaction, cardId: string) =>
    cardId !== NEW && expenses.some((e) => e.cardId === cardId && e.date === r.date && Math.abs(e.amount - r.amount) < 0.005);

  const withDupes = (list: ReviewRow[], cardId: string) =>
    list.map((r) => {
      const duplicate = isDupe(r, cardId);
      if (duplicate) return { ...r, duplicate, include: false };
      if (r.duplicate) return { ...r, duplicate: false, include: r.amount > 0 };
      return r;
    });

  const reset = () => {
    run.current += 1;
    file.current = null;
    buffer.current = null;
    setMeta(emptyMeta);
    setRows([]);
    setSaveError("");
    setStage({ kind: "pick" });
  };

  useEffect(() => {
    if (!open) {
      run.current += 1;
      return;
    }
    reset();
    if (initialFile) start(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFile]);

  async function start(f: File) {
    const id = ++run.current;
    file.current = f;
    try {
      buffer.current = await f.arrayBuffer();
    } catch {
      return setStage({ kind: "error", message: "Hindi mabuksan ang file." });
    }
    const name = f.name.toLowerCase();
    if (name.endsWith(".pdf") || f.type === "application/pdf") return readPdf(id);
    if (f.type.startsWith("image/")) return analyze(id, [{ images: [await fileToBase64(f)] }]);
    if (/\.(csv|txt)$/.test(name)) return analyze(id, chunkPages([new TextDecoder().decode(buffer.current).slice(0, 120_000)]).map((text) => ({ text })));
    setStage({ kind: "error", message: "PDF, larawan (JPG/PNG) o CSV lang ang kaya ko." });
  }

  async function readPdf(id: number, password?: string) {
    setStage({ kind: "working", title: "Binubuksan ang PDF…" });
    try {
      const pdf = await openPdf(buffer.current!, password);
      const pages = await pdfToText(pdf, (n, t) => id === run.current && setStage({ kind: "working", title: "Binabasa ang PDF…", detail: `Page ${n} of ${t}` }));
      if (id !== run.current) return;
      if (pages.join("").replace(/\s/g, "").length > 300) return analyze(id, chunkPages(pages).map((text) => ({ text })));
      const images = await pdfToImages(pdf, 8, (n) => setStage({ kind: "working", title: "Scanned ang PDF, ginagawang larawan…", detail: `Page ${n}` }));
      return analyze(id, [{ images }]);
    } catch (err) {
      if (err instanceof PdfPasswordError) return setStage({ kind: "password", wrong: err.incorrect });
      setStage({ kind: "error", message: "Hindi mabasa ang PDF na ito." });
    }
  }

  async function analyze(id: number, jobs: { text?: string; images?: { data: string; mediaType: string }[] }[]) {
    const merged: SoaMeta = { ...emptyMeta };
    const tx: SoaTransaction[] = [];
    try {
      for (let i = 0; i < jobs.length; i++) {
        setStage({
          kind: "working",
          title: "Binabasa ni Claude ang SOA mo…",
          detail: jobs.length > 1 ? `Bahagi ${i + 1} of ${jobs.length}` : "Karaniwan wala pang isang minuto.",
        });
        const r = await api.analyzeSoa(jobs[i]);
        if (id !== run.current) return;
        (Object.keys(merged) as (keyof SoaMeta)[]).forEach((k) => {
          if (merged[k] == null && r.meta[k] != null) (merged as unknown as Record<string, unknown>)[k] = r.meta[k];
        });
        tx.push(...r.transactions);
      }
    } catch (err) {
      if (id === run.current) setStage({ kind: "error", message: err instanceof Error ? err.message : String(err) });
      return;
    }
    if (!tx.length) return setStage({ kind: "error", message: "Wala akong nakitang transaction. Siguraduhing SOA ito ng credit card." });

    const match = merged.last4 ? cards.find((c) => c.last4 === merged.last4) : undefined;
    const cardId = match ? match.id : merged.last4 || merged.bank || !cards.length ? NEW : cards[0].id;
    const list: ReviewRow[] = tx.map((t, key) => ({ ...t, date: toYMD(t.date), key, include: t.amount > 0, duplicate: false }));
    setMeta(merged);
    setTarget(cardId);
    setRows(withDupes(list, cardId));
    setStage({ kind: "review" });
  }

  const chosen = rows.filter((r) => r.include);
  const sum = chosen.reduce((a, r) => a + r.amount, 0);
  const newCard = cardFromMeta(meta);

  async function save() {
    if (!chosen.length) return setSaveError("Walang napiling linya.");
    setSaveError("");
    const source = `SOA ${file.current?.name ?? ""}`.slice(0, 80);
    const added = new Date().toISOString();
    try {
      const cardId = await onSave({
        expenses: chosen.map((r) => ({
          date: r.date,
          cardId: target === NEW ? "" : target,
          merchant: r.description,
          category: r.category,
          amount: r.amount,
          status: "Unpaid",
          source,
          notes: r.type !== "charge" ? r.type : "",
          added,
        })),
        cardId: target === NEW ? undefined : target,
        newCard: target === NEW ? newCard : undefined,
      });
      onSaved(cardId ?? (target === NEW ? undefined : target), [...new Set(chosen.map((r) => r.date.slice(0, 7)))]);
      onClose();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : String(err));
    }
  }

  const footer =
    stage.kind === "review" ? (
      <>
        <Button onClick={reset} disabled={saving}>
          Ibang file
        </Button>
        <Button variant="dark" onClick={save} disabled={saving || !chosen.length}>
          {saving ? "Inililista…" : `Ilista ang ${chosen.length} · ${peso(sum, true)}`}
        </Button>
      </>
    ) : stage.kind === "error" ? (
      <>
        <span />
        <Button variant="dark" onClick={reset}>
          Ibang file
        </Button>
      </>
    ) : undefined;

  return (
    <Dialog open={open} onClose={onClose} title="I-upload ang SOA" wide={stage.kind === "review"} footer={footer}>
      {stage.kind === "pick" && (
        <>
          <Dropzone onFile={start} />
          <Hint>
            Sa browser mo binubuksan ang file. Ang text ng statement ay ipinababasa kay Claude para hanapin ang mga transaction; walang naise-save hangga’t hindi mo
            pinipindot ang “Ilista”.
          </Hint>
        </>
      )}

      {stage.kind === "working" && <Progress title={stage.title} detail={stage.detail} />}

      {stage.kind === "password" && <PasswordPrompt wrong={stage.wrong} onSubmit={(pw) => readPdf(run.current, pw)} onBack={reset} />}

      {stage.kind === "error" && <FormError>{stage.message}</FormError>}

      {stage.kind === "review" && (
        <>
          <SoaSummary meta={meta} />
          <Field label="Ilista sa card na ito" className="max-w-[420px]">
            <Select
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                setRows((list) => withDupes(list, e.target.value));
              }}
            >
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {cardLabel(c)}
                </option>
              ))}
              <option value={NEW}>+ Bagong card: {cardLabel({ id: "", limit: 0, statementDay: 0, dueDay: 0, notes: "", name: "", bank: "", last4: "", ...newCard })}</option>
            </Select>
          </Field>
          <Hint>
            Naka-check ang mga gastos. Ang payments at refunds ay hindi naka-check para hindi madoble kapag minarkahan mong bayad. Ang “Nasa lista na” ay may kapareho
            nang petsa at halaga sa card na ito.
          </Hint>
          <SoaReviewTable
            rows={rows}
            onChange={(key, patch) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)))}
            onToggleAll={(include) => setRows((list) => list.map((r) => ({ ...r, include })))}
          />
          <FormError>{saveError}</FormError>
        </>
      )}
    </Dialog>
  );
}
