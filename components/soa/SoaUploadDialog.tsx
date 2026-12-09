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

type UploadStage =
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
  onSave: (saveRequest: SoaSaveRequest) => Promise<string | undefined>;
  onSaved: (cardId: string | undefined, monthsAdded: string[]) => void;
}

const NEW = "__new";
const emptyMeta: SoaMeta = { bank: null, cardName: null, last4: null, statementDate: null, dueDate: null, totalDue: null, minimumDue: null, creditLimit: null };

/** Converts statement metadata into the optional card fields used when creating a card. */
function cardFromMeta(metadata: SoaMeta): Partial<Card> {
  const statementDate = parseLocal(metadata.statementDate ?? "");
  const dueDate = parseLocal(metadata.dueDate ?? "");
  return {
    name: metadata.cardName || `${metadata.bank || "Card"}${metadata.last4 ? ` ${metadata.last4}` : ""}`,
    bank: metadata.bank ?? "",
    last4: metadata.last4 ?? "",
    limit: metadata.creditLimit ?? 0,
    statementDay: statementDate ? statementDate.getDate() : 0,
    dueDay: dueDate ? dueDate.getDate() : 0,
    notes: "Galing sa SOA",
  };
}

/** Guides users through selecting, reading, reviewing, and saving SOA or screenshot transactions. */
export function SoaUploadDialog({ open, initialFiles, cards, expenses, saving, onClose, onSave, onSaved }: Props) {
  const [uploadStage, setUploadStage] = useState<UploadStage>({ kind: "pick" });
  const [statementMeta, setStatementMeta] = useState<SoaMeta>(emptyMeta);
  const [reviewRows, setReviewRows] = useState<ReviewRow[]>([]);
  const [targetCardId, setTargetCardId] = useState<string>(NEW);
  const [saveErrorMessage, setSaveErrorMessage] = useState("");
  const [screenshotTray, setScreenshotTray] = useState<File[]>([]);
  const [fileSelectionErrorMessage, setFileSelectionErrorMessage] = useState("");
  const runIdRef = useRef(0);
  const sourceFileRef = useRef<File | null>(null);
  const sourceLabelRef = useRef("SOA");
  const fileBufferRef = useRef<ArrayBuffer | null>(null);

  /** Checks whether a transaction already exists for the selected card. */
  const isDuplicate = (transaction: SoaTransaction, cardId: string) =>
    cardId !== NEW &&
    expenses.some(
      (expense) =>
        expense.cardId === cardId &&
        expense.date === transaction.date &&
        Math.abs(expense.amount - transaction.amount) < 0.005,
    );

  /** Marks matching rows as duplicates and excludes them from saving. */
  const markDuplicates = (reviewRows: ReviewRow[], cardId: string) =>
    reviewRows.map((row) => {
      const duplicate = isDuplicate(row, cardId);
      if (duplicate) return { ...row, duplicate, include: false };
      if (row.duplicate) return { ...row, duplicate: false, include: row.amount > 0 };
      return row;
    });

  /** Clears upload state and invalidates any in-progress file-reading run. */
  const reset = () => {
    runIdRef.current += 1;
    sourceFileRef.current = null;
    fileBufferRef.current = null;
    setStatementMeta(emptyMeta);
    setReviewRows([]);
    setSaveErrorMessage("");
    setFileSelectionErrorMessage("");
    setScreenshotTray([]);
    setUploadStage({ kind: "pick" });
  };

  /** Queues screenshots or starts reading selected non-image files immediately. */
  const addFiles = (selectedFiles: File[]) => {
    setFileSelectionErrorMessage("");
    const imageFiles = selectedFiles.filter((selectedFile) => selectedFile.type.startsWith("image/"));
    if (imageFiles.length && imageFiles.length === selectedFiles.length) {
      setScreenshotTray((currentTray) => [...currentTray, ...imageFiles].slice(0, 20));
    } else {
      start(selectedFiles.filter((selectedFile) => !selectedFile.type.startsWith("image/")));
    }
  };

  useEffect(() => {
    if (!open) {
      runIdRef.current += 1;
      return;
    }
    reset();
    if (initialFiles.length) addFiles(initialFiles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFiles]);

  // Ctrl+V / ⌘V anywhere while choosing files adds the screenshot to the tray.
  useEffect(() => {
    if (!open || uploadStage.kind !== "pick") return;
    /** Adds pasted screenshots to the queue while the file-selection stage is active. */
    const onPaste = (pasteEvent: ClipboardEvent) => {
      const imageFiles = imagesFromDataTransfer(pasteEvent.clipboardData);
      if (!imageFiles.length) return;
      pasteEvent.preventDefault();
      addFiles(imageFiles);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, uploadStage.kind]);

  /** Reads the selected file and routes it to the matching PDF, CSV, text, or image parser. */
  async function start(selectedFiles: File[]) {
    const runId = ++runIdRef.current;
    const imageFiles = selectedFiles.filter((selectedFile) => selectedFile.type.startsWith("image/"));
    if (imageFiles.length) return readImages(runId, imageFiles);
    const sourceFile = selectedFiles[0];
    sourceFileRef.current = sourceFile;
    sourceLabelRef.current = `SOA ${sourceFile.name}`;
    try {
      fileBufferRef.current = await sourceFile.arrayBuffer();
    } catch {
      return setUploadStage({ kind: "error", message: "Hindi mabuksan ang file." });
    }
    const fileName = sourceFile.name.toLowerCase();
    if (fileName.endsWith(".pdf") || sourceFile.type === "application/pdf") return readPdf(runId);
    const fileText = new TextDecoder().decode(fileBufferRef.current);
    if (fileName.endsWith(".csv")) return analyze(runId, csvToText(fileText));
    if (fileName.endsWith(".txt")) return analyze(runId, fileText);
    setUploadStage({ kind: "error", message: "PDF, CSV o screenshot (PNG/JPG) lang ang kaya ko." });
  }

  /** Runs browser-side OCR for screenshots and opens a review or error state. */
  async function readImages(runId: number, imageFiles: File[]) {
    sourceFileRef.current = imageFiles[0];
    sourceLabelRef.current = imageFiles.length > 1 ? `Screenshots (${imageFiles.length})` : `Screenshot ${imageFiles[0].name}`;
    setUploadStage({ kind: "working", title: "Inihahanda ang screenshot reader…" });
    try {
      const imageTexts = await ocrImages(imageFiles, (imageIndex, totalImages, progress, loading) => {
        if (runId !== runIdRef.current) return;
        setUploadStage({
          kind: "working",
          title: loading
            ? "Dina-download ang screenshot reader (unang beses lang)…"
            : `Binabasa ang screenshot ${imageIndex + 1} of ${totalImages}…`,
          detail: `${Math.round(progress * 100)}%`,
        });
      });
      if (runId !== runIdRef.current) return;
      // A screenshot of a printed SOA reads best with the statement rules; app lists with the screenshot rules.
      const statementResult = parseSoa(imageTexts.join("\n"));
      const screenshotTransactions = parseScreenshotText(imageTexts.join("\n"));
      const parsedResult: SoaResult =
        screenshotTransactions.length > statementResult.transactions.length
          ? { meta: statementResult.meta, transactions: screenshotTransactions }
          : statementResult;
      showReview(
        runId,
        parsedResult,
        "Wala akong nabasang transaction sa screenshot. Siguraduhing kita at malinaw ang petsa, pangalan at halaga, o ilista nang mano-mano.",
      );
    } catch (caughtError) {
      if (runId === runIdRef.current) {
        setUploadStage({
          kind: "error",
          message: caughtError instanceof Error ? caughtError.message : "Hindi mabasa ang screenshot.",
        });
      }
    }
  }

  /** Opens a PDF, prompts for a password when needed, and parses its text pages. */
  async function readPdf(runId: number, password?: string) {
    setUploadStage({ kind: "working", title: "Binubuksan ang PDF…" });
    try {
      const pdf = await openPdf(fileBufferRef.current!, password);
      const pages = await pdfToText(pdf, (pageNumber, totalPages) =>
        runId === runIdRef.current &&
        setUploadStage({ kind: "working", title: "Binabasa ang PDF…", detail: `Page ${pageNumber} of ${totalPages}` }),
      );
      if (runId !== runIdRef.current) return;
      if (pages.join("").replace(/\s/g, "").length > 300) return analyze(runId, pages.join("\n"));
      setUploadStage({
        kind: "error",
        message: "Mukhang scanned na larawan ang PDF na ito, kaya walang text na mababasa. Gamitin ang PDF na galing mismo sa bangko (email o app), o ilista nang mano-mano.",
      });
    } catch (caughtError) {
      if (caughtError instanceof PdfPasswordError) return setUploadStage({ kind: "password", wrong: caughtError.incorrect });
      setUploadStage({ kind: "error", message: "Hindi mabasa ang PDF na ito." });
    }
  }

  /** Parses statement text and passes the result to the review-state handler. */
  function analyze(runId: number, text: string) {
    showReview(
      runId,
      parseSoa(text),
      "Wala akong nakitang transaction sa file na ito. Baka iba ang ayos ng SOA ng bangko mo — ilista muna nang mano-mano, at sabihan ako para maidagdag ang format.",
    );
  }

  /** Builds review rows and selects a card, or reports an error when parsing found no transactions. */
  function showReview(runId: number, parsedResult: SoaResult, emptyMessage: string) {
    if (runId !== runIdRef.current) return;
    const { meta: statementMeta, transactions } = parsedResult;
    if (!transactions.length) return setUploadStage({ kind: "error", message: emptyMessage });

    const matchedCard = statementMeta.last4 ? cards.find((card) => card.last4 === statementMeta.last4) : undefined;
    const cardId = matchedCard
      ? matchedCard.id
      : statementMeta.last4 || statementMeta.bank || !cards.length
        ? NEW
        : cards[0].id;
    const reviewRows: ReviewRow[] = transactions.map((transaction, rowIndex) => ({
      ...transaction,
      date: toYMD(transaction.date),
      key: rowIndex,
      include: transaction.amount > 0,
      duplicate: false,
    }));
    setStatementMeta(statementMeta);
    setTargetCardId(cardId);
    setReviewRows(markDuplicates(reviewRows, cardId));
    setUploadStage({ kind: "review" });
  }

  const includedRows = reviewRows.filter((row) => row.include);
  const includedTotal = includedRows.reduce((total, row) => total + row.amount, 0);
  const newCard = cardFromMeta(statementMeta);

  /** Saves included review rows and notifies the parent of the saved card and months. */
  async function save() {
    if (!includedRows.length) return setSaveErrorMessage("Walang napiling linya.");
    setSaveErrorMessage("");
    const sourceLabel = sourceLabelRef.current.slice(0, 80);
    const addedTimestamp = new Date().toISOString();
    try {
      const savedCardId = await onSave({
        expenses: includedRows.map((row) => ({
          date: row.date,
          cardId: targetCardId === NEW ? "" : targetCardId,
          merchant: row.description,
          category: row.category,
          amount: row.amount,
          status: "Unpaid",
          source: sourceLabel,
          notes: row.type !== "charge" ? row.type : "",
          added: addedTimestamp,
        })),
        cardId: targetCardId === NEW ? undefined : targetCardId,
        newCard: targetCardId === NEW ? newCard : undefined,
      });
      onSaved(
        savedCardId ?? (targetCardId === NEW ? undefined : targetCardId),
        [...new Set(includedRows.map((row) => row.date.slice(0, 7)))],
      );
      onClose();
    } catch (caughtError) {
      setSaveErrorMessage(caughtError instanceof Error ? caughtError.message : String(caughtError));
    }
  }

  const footer =
    uploadStage.kind === "review" ? (
      <>
        <Button onClick={reset} disabled={saving}>
          Ibang file
        </Button>
        <Button variant="dark" onClick={save} disabled={saving || !includedRows.length}>
          {saving ? "Inililista…" : `Ilista ang ${includedRows.length} · ${peso(includedTotal, true)}`}
        </Button>
      </>
    ) : uploadStage.kind === "error" ? (
      <>
        <span />
        <Button variant="dark" onClick={reset}>
          Ibang file
        </Button>
      </>
    ) : undefined;

  return (
    <Dialog open={open} onClose={onClose} title="I-upload ang SOA o screenshot" wide={uploadStage.kind === "review"} footer={footer}>
      {uploadStage.kind === "pick" && (
        <>
          <Dropzone onFiles={addFiles} onError={setFileSelectionErrorMessage} />
          <FormError>{fileSelectionErrorMessage}</FormError>
          <ScreenshotTray
            files={screenshotTray}
            onRemove={(fileIndex) => setScreenshotTray((currentTray) => currentTray.filter((_, trayIndex) => trayIndex !== fileIndex))}
            onClear={() => setScreenshotTray([])}
            onRead={() => start(screenshotTray)}
          />
          <Hint>
            Libre at pribado: sa browser mo lang binabasa ang SOA at screenshot, walang ipinapadala kahit saan. (Sa unang screenshot, ida-download muna ang libreng reader, mga 10 MB.) Walang naise-save hangga’t hindi mo pinipindot ang “Ilista”.
          </Hint>
        </>
      )}

      {uploadStage.kind === "working" && <Progress title={uploadStage.title} detail={uploadStage.detail} />}

      {uploadStage.kind === "password" && (
        <PasswordPrompt
          isPasswordIncorrect={uploadStage.wrong}
          onSubmit={(password) => readPdf(runIdRef.current, password)}
          onBack={reset}
        />
      )}

      {uploadStage.kind === "error" && <FormError>{uploadStage.message}</FormError>}

      {uploadStage.kind === "review" && (
        <>
          <SoaSummary meta={statementMeta} />
          <Field label="Ilista sa card na ito" className="max-w-[420px]">
            <Dropdown
              ariaLabel="Ilista sa card na ito"
              value={targetCardId}
              onChange={(cardId) => {
                setTargetCardId(cardId);
                setReviewRows((currentRows) => markDuplicates(currentRows, cardId));
              }}
              options={[
                ...cards.map((card) => ({ value: card.id, label: card.name || card.bank || "Card", hint: cardHint(card) })),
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
            rows={reviewRows}
            onChange={(rowKey, rowChanges) =>
              setReviewRows((currentRows) => currentRows.map((row) => (row.key === rowKey ? { ...row, ...rowChanges } : row)))
            }
            onToggleAll={(include) => setReviewRows((currentRows) => currentRows.map((row) => ({ ...row, include })))}
          />
          <FormError>{saveErrorMessage}</FormError>
        </>
      )}
    </Dialog>
  );
}
