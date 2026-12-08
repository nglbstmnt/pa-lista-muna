// Browser-only PDF helpers built on pdf.js. Password-protected SOAs are opened locally;
// the password never leaves the browser.
import type { PDFDocumentProxy } from "pdfjs-dist";

export class PdfPasswordError extends Error {
  constructor(public incorrect: boolean) {
    super(incorrect ? "Incorrect password" : "Password required");
  }
}

async function pdfjs() {
  const lib = await import("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return lib;
}

export async function openPdf(buffer: ArrayBuffer, password?: string): Promise<PDFDocumentProxy> {
  const lib = await pdfjs();
  try {
    // pdf.js detaches the buffer it is given, so always pass a copy.
    return await lib.getDocument({ data: new Uint8Array(buffer.slice(0)), password: password || undefined }).promise;
  } catch (err) {
    const e = err as { name?: string; code?: number };
    if (e?.name === "PasswordException") throw new PdfPasswordError(e.code === 2);
    throw err;
  }
}

/** Rebuilds visual lines from positioned text items, page by page. */
export async function pdfToText(pdf: PDFDocumentProxy, onPage?: (n: number, total: number) => void): Promise<string[]> {
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    onPage?.(i, pdf.numPages);
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const rows: { y: number; items: { x: number; s: string }[] }[] = [];
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const x = item.transform[4] as number;
      const y = item.transform[5] as number;
      let row = rows.find((r) => Math.abs(r.y - y) <= 3);
      if (!row) rows.push((row = { y, items: [] }));
      row.items.push({ x, s: item.str.trim() });
    }
    rows.sort((a, b) => b.y - a.y);
    pages.push(rows.map((r) => r.items.sort((a, b) => a.x - b.x).map((t) => t.s).join("   ")).join("\n"));
  }
  return pages;
}

/** Renders the first pages as JPEG base64, for scanned statements with no text layer. */
export async function pdfToImages(pdf: PDFDocumentProxy, maxPages = 8, onPage?: (n: number) => void) {
  const out: { data: string; mediaType: string }[] = [];
  for (let i = 1; i <= Math.min(pdf.numPages, maxPages); i++) {
    onPage?.(i);
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1.6 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    await page.render({ canvasContext: ctx, viewport }).promise;
    out.push({ data: canvas.toDataURL("image/jpeg", 0.85).split(",")[1], mediaType: "image/jpeg" });
  }
  return out;
}

export function fileToBase64(file: File): Promise<{ data: string; mediaType: string }> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve({ data: String(r.result).split(",")[1], mediaType: file.type || "image/jpeg" });
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

/** Splits page texts into chunks small enough for one request each. */
export function chunkPages(pages: string[], maxChars = 45000): string[] {
  const chunks: string[] = [];
  let cur = "";
  pages.forEach((p, i) => {
    const block = `--- Page ${i + 1} ---\n${p}\n\n`;
    if (cur && cur.length + block.length > maxChars) {
      chunks.push(cur);
      cur = "";
    }
    cur += block;
  });
  if (cur) chunks.push(cur);
  return chunks;
}
