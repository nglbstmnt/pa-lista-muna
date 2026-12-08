"use client";

import { useEffect, useRef, useState } from "react";
import { peso, toYMD, parseLocal } from "@/lib/format";
import { cardHint, cardLabel } from "@/lib/money";
import { PdfPasswordError, openPdf, pdfToText } from "@/lib/pdf";
import { imagesFromDataTransfer } from "@/lib/clipboard";
import { ocrImages } from "@/lib/ocr";
import { csvToText, parseScreenshotText, parseSoa } from "@/lib/soa-parser";
import type { Card, Expense, ReviewRow, SoaMeta, SoaResult, SoaTransaction } from "@/lib/types";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Dropdown } from "../ui/Dropdown";
import { Field, FormError, Hint } from "../ui/Field";
import { Progress } from "../ui/Spinner";
import { Dropzone } from "./Dropzone";
import { PasswordPrompt } from "./PasswordPrompt";
import { ScreenshotTray } from "./ScreenshotTray";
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
  initialFiles: File[];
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

/**
 * Upload a SOA (PDF/CSV) or screenshots → (password) → read on this device (rules; OCR for
 * screenshots) → review & edit → save. Free; files never leave the browser.
 */
export function SoaUploadDialog({ open, initialFiles, cards, expenses, saving, onClose, onSave, onSaved }: Props) {
  const [stage, setStage] = useState<Stage>({ kind: "pick" });
  const [meta, setMeta] = useState<SoaMeta>(emptyMeta);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [target, setTarget] = useState<string>(NEW);
  const [saveError, setSaveError] = useState("");
  const [tray, setTray] = useState<File[]>([]);
  const [pickError, setPickError] = useState("");
  const run = useRef(0);
  const file = useRef<File | null>(null);
  const source = useRef("SOA");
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
    setPickError("");
    setTray([]);
    setStage({ kind: "pick" });
  };

  /** Screenshots wait in the tray (so several can be pasted one by one); a PDF or CSV is read right away. */
  const addFiles = (files: File[]) => {
    setPickError("");
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (images.length && images.length === files.length) setTray((t) => [...t, ...images].slice(0, 20));
    else start(files.filter((f) => !f.type.startsWith("image/")));
  };

  useEffect(() => {
    if (!open) {
      run.current += 1;
      return;
    }
    reset();
    if (initialFiles.length) addFiles(initialFiles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFiles]);

  // Ctrl+V / ⌘V anywhere while choosing files adds the screenshot to the tray.
  useEffect(() => {
    if (!open || stage.kind !== "pick") return;
    const onPaste = (e: ClipboardEvent) => {
      const images = imagesFromDataTransfer(e.clipboardData);
      if (!images.length) return;
      e.preventDefault();
      addFiles(images);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stage.kind]);

  async function start(files: File[]) {
    const id = ++run.current;
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (images.length) return readImages(id, images);
    const f = files[0];
    file.current = f;
    source.current = `SOA ${f.name}`;
    try {
      buffer.current = await f.arrayBuffer();
    } catch {
      return setStage({ kind: "error", message: "Hindi mabuksan ang file." });
    }
    const name = f.name.toLowerCase();
    if (name.endsWith(".pdf") || f.type === "application/pdf") return readPdf(id);
    const raw = new TextDecoder().decode(buffer.current);
    if (name.endsWith(".csv")) return analyze(id, csvToText(raw));
    if (name.endsWith(".txt")) return analyze(id, raw);
    setStage({ kind: "error", message: "PDF, CSV o screenshot (PNG/JPG) lang ang kaya ko." });
  }

  /** Screenshots: OCR each image in the browser, then read the rows. */
  async function readImages(id: number, images: File[]) {
    file.current = images[0];
    source.current = images.length > 1 ? `Screenshots (${images.length})` : `Screenshot ${images[0].name}`;
    setStage({ kind: "working", title: "Inihahanda ang screenshot reader…" });
    try {
      const texts = await ocrImages(images, (i, total, progress, loading) => {
        if (id !== run.current) return;
        setStage({
          kind: "working",
          title: loading ? "Dina-download ang screenshot reader (unang beses lang)…" : `Binabasa ang screenshot ${i + 1} of ${total}…`,
          detail: `${Math.round(progress * 100)}%`,
        });
      });
      if (id !== run.current) return;
      // A screenshot of a printed SOA reads best with the statement rules; app lists with the screenshot rules.
      const asSoa = parseSoa(texts.join("\n"));
      const asList = parseScreenshotText(texts.join("\n"));
      const result: SoaResult = asList.length > asSoa.transactions.length ? { meta: asSoa.meta, transactions: asList } : asSoa;
      review0(id, result, "Wala akong nabasang transaction sa screenshot. Siguraduhing kita at malinaw ang petsa, pangalan at halaga, o ilista nang mano-mano.");
    } catch (err) {
      if (id === run.current) setStage({ kind: "error", message: err instanceof Error ? err.message : "Hindi mabasa ang screenshot." });
    }
  }

  async function readPdf(id: number, password?: string) {
    setStage({ kind: "working", title: "Binubuksan ang PDF…" });
    try {
      const pdf = await openPdf(buffer.current!, password);
      const pages = await pdfToText(pdf, (n, t) => id === run.current && setStage({ kind: "working", title: "Binabasa ang PDF…", detail: `Page ${n} of ${t}` }));
      if (id !== run.current) return;
      if (pages.join("").replace(/\s/g, "").length > 300) return analyze(id, pages.join("\n"));
      setStage({
        kind: "error",
        message: "Mukhang scanned na larawan ang PDF na ito, kaya walang text na mababasa. Gamitin ang PDF na galing mismo sa bangko (email o app), o ilista nang mano-mano.",
      });
    } catch (err) {
      if (err instanceof PdfPasswordError) return setStage({ kind: "password", wrong: err.incorrect });
      setStage({ kind: "error", message: "Hindi mabasa ang PDF na ito." });
    }
  }

  function analyze(id: number, text: string) {
    review0(
      id,
      parseSoa(text),
      "Wala akong nakitang transaction sa file na ito. Baka iba ang ayos ng SOA ng bangko mo — ilista muna nang mano-mano, at sabihan ako para maidagdag ang format.",
    );
  }

  /** Shows the review table for a parse result, or an error when nothing was found. */
  function review0(id: number, result: SoaResult, emptyMessage: string) {
    if (id !== run.current) return;
    const { meta: merged, transactions: tx } = result;
    if (!tx.length) return setStage({ kind: "error", message: emptyMessage });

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
    const src = source.current.slice(0, 80);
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
          source: src,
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
    <Dialog open={open} onClose={onClose} title="I-upload ang SOA o screenshot" wide={stage.kind === "review"} footer={footer}>
      {stage.kind === "pick" && (
        <>
          <Dropzone onFiles={addFiles} onError={setPickError} />
          <FormError>{pickError}</FormError>
          <ScreenshotTray
            files={tray}
            onRemove={(i) => setTray((t) => t.filter((_, j) => j !== i))}
            onClear={() => setTray([])}
            onRead={() => start(tray)}
          />
          <Hint>
            Libre at pribado: sa browser mo lang binabasa ang SOA at screenshot, walang ipinapadala kahit saan. (Sa unang screenshot, ida-download muna ang libreng reader, mga 10 MB.) Walang naise-save hangga’t hindi mo pinipindot ang “Ilista”.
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
            <Dropdown
              ariaLabel="Ilista sa card na ito"
              value={target}
              onChange={(v) => {
                setTarget(v);
                setRows((list) => withDupes(list, v));
              }}
              options={[
                ...cards.map((c) => ({ value: c.id, label: c.name || c.bank || "Card", hint: cardHint(c) })),
                {
                  value: NEW,
                  label: `+ Bagong card: ${cardLabel({ id: "", limit: 0, statementDay: 0, dueDay: 0, notes: "", name: "", bank: "", last4: "", ...newCard })}`,
                  hint: "Gagawin mula sa detalye ng SOA",
                },
              ]}
            />
          </Field>
          <Hint>
            Naka-check ang mga gastos. Ang payments at refunds ay hindi naka-check para hindi madoble kapag minarkahan mong bayad. Ang “Nasa lista na” ay may kapareho
            nang petsa at halaga sa card na ito. I-check ang listahan laban sa SOA — kung may kulang, idagdag nang mano-mano.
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
