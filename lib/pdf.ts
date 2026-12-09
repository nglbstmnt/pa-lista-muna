// Browser-only PDF helpers built on pdf.js. Password-protected SOAs are opened locally;
// the password never leaves the browser.
import type { PDFDocumentProxy } from "pdfjs-dist";

export class PdfPasswordError extends Error {
  constructor(public incorrect: boolean) {
    super(incorrect ? "Incorrect password" : "Password required");
  }
}

async function pdfjs() {
  const pdfLibrary = await import("pdfjs-dist");
  pdfLibrary.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfLibrary;
}

export async function openPdf(pdfBuffer: ArrayBuffer, password?: string): Promise<PDFDocumentProxy> {
  const pdfLibrary = await pdfjs();
  try {
    // pdf.js detaches the buffer it is given, so always pass a copy.
    return await pdfLibrary.getDocument({ data: new Uint8Array(pdfBuffer.slice(0)), password: password || undefined }).promise;
  } catch (caughtError) {
    const pdfError = caughtError as { name?: string; code?: number };
    if (pdfError?.name === "PasswordException") throw new PdfPasswordError(pdfError.code === 2);
    throw caughtError;
  }
}

/** Rebuilds visual lines from positioned text items, page by page. */
export async function pdfToText(
  pdf: PDFDocumentProxy,
  onPage?: (pageNumber: number, totalPages: number) => void,
): Promise<string[]> {
  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    onPage?.(pageNumber, pdf.numPages);
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const rows: { yPosition: number; items: { xPosition: number; text: string }[] }[] = [];
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const xPosition = item.transform[4] as number;
      const yPosition = item.transform[5] as number;
      let textRow = rows.find((row) => Math.abs(row.yPosition - yPosition) <= 3);
      if (!textRow) rows.push((textRow = { yPosition, items: [] }));
      textRow.items.push({ xPosition, text: item.str.trim() });
    }
    rows.sort((firstRow, secondRow) => secondRow.yPosition - firstRow.yPosition);
    pages.push(
      rows
        .map((row) =>
          row.items
            .sort((firstItem, secondItem) => firstItem.xPosition - secondItem.xPosition)
            .map((textItem) => textItem.text)
            .join("   "),
        )
        .join("\n"),
    );
  }
  return pages;
}
