// Copies the pdf.js worker into /public so the browser can load it from the app's own origin.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "pdfjs-dist", "build", "pdf.worker.min.mjs");
const dest = join(root, "public", "pdf.worker.min.mjs");

if (existsSync(src)) {
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  console.log("PaLista: copied pdf.js worker to public/");
} else {
  console.warn("PaLista: pdfjs-dist not found; PDF upload will not work until it is installed.");
}
