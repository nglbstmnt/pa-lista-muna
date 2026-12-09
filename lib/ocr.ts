// Free, in-browser OCR for screenshots, using Tesseract.js (open source).
// The engine and English language data download from the jsDelivr CDN the first time
// (about 10 MB, then cached by the browser). Images are read on this device; nothing is uploaded.

const SCRIPT = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";

interface TesseractWorker {
  recognize(image: Blob): Promise<{ data: { text: string } }>;
  setParameters(params: Record<string, string>): Promise<unknown>;
  terminate(): Promise<unknown>;
}

interface TesseractGlobal {
  createWorker(
    langs: string,
    oem?: number,
    options?: { logger?: (message: { status: string; progress: number }) => void },
  ): Promise<TesseractWorker>;
}

declare global {
  interface Window {
    Tesseract?: TesseractGlobal;
  }
}

let worker: Promise<TesseractWorker> | null = null;
let reportProgress: ((status: string, progress: number) => void) | null = null;

function loadScript(): Promise<TesseractGlobal> {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  return new Promise((resolve, reject) => {
    const scriptElement = document.createElement("script");
    scriptElement.src = SCRIPT;
    scriptElement.async = true;
    scriptElement.onload = () =>
      window.Tesseract ? resolve(window.Tesseract) : reject(new Error("OCR engine failed to start."));
    scriptElement.onerror = () => reject(new Error("Hindi ma-download ang OCR engine. Tingnan ang internet connection mo."));
    document.head.appendChild(scriptElement);
  });
}

async function getWorker(): Promise<TesseractWorker> {
  if (!worker) {
    worker = (async () => {
      const tesseract = await loadScript();
      const workerInstance = await tesseract.createWorker("eng", 1, {
        logger: (message) => reportProgress?.(message.status, message.progress),
      });
      // Treat each screenshot as one block of rows, so a merchant and the amount on its right
      // stay on the same line; keep the spacing between columns.
      await workerInstance.setParameters({ tessedit_pageseg_mode: "6", preserve_interword_spaces: "1" });
      return workerInstance;
    })().catch((caughtError) => {
      worker = null;
      throw caughtError;
    });
  }
  return worker;
}

/** Reads the text of each image in turn. `onProgress` gets the image number and 0–1 progress. */
export async function ocrImages(files: File[], onProgress: (index: number, total: number, progress: number, loading: boolean) => void): Promise<string[]> {
  const texts: string[] = [];
  let currentImageIndex = 0;
  reportProgress = (status, progress) => onProgress(currentImageIndex, files.length, progress, !/recogniz/i.test(status));
  try {
    const workerInstance = await getWorker();
    for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
      currentImageIndex = fileIndex;
      onProgress(fileIndex, files.length, 0, false);
      const { data } = await workerInstance.recognize(files[fileIndex]);
      texts.push(data.text);
    }
  } finally {
    reportProgress = null;
  }
  return texts;
}
