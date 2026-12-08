// Getting screenshots out of the clipboard (Ctrl+V / ⌘V, or the "I-paste" button).

const IMAGE = /^image\/(png|jpe?g|webp|gif|bmp)$/i;

const stamp = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

/** Pasted images often arrive as "image.png"; give them a readable, unique name. */
function named(blob: Blob, i: number): File {
  const ext = (blob.type.split("/")[1] || "png").replace("jpeg", "jpg");
  const original = blob instanceof File ? blob.name : "";
  const generic = !original || /^image\.(png|jpe?g|gif|webp)$/i.test(original);
  return new File([blob], generic ? `screenshot-${stamp()}${i ? `-${i + 1}` : ""}.${ext}` : original, { type: blob.type });
}

/** Image files in a paste or drop event (empty when it holds only text). */
export function imagesFromDataTransfer(data: DataTransfer | null): File[] {
  if (!data) return [];
  const files: File[] = [];
  for (const item of Array.from(data.items ?? [])) {
    if (item.kind === "file" && IMAGE.test(item.type)) {
      const f = item.getAsFile();
      if (f) files.push(f);
    }
  }
  if (!files.length) for (const f of Array.from(data.files ?? [])) if (IMAGE.test(f.type)) files.push(f);
  return files.map(named);
}

export const canReadClipboard = () => typeof navigator !== "undefined" && !!navigator.clipboard && "read" in navigator.clipboard;

/** Reads images with the async Clipboard API (needs a click and, in some browsers, permission). */
export async function readClipboardImages(): Promise<File[]> {
  if (!canReadClipboard()) throw new Error("Hindi suportado ng browser na ito. Pindutin ang Ctrl+V (o ⌘V) para mag-paste.");
  let items: ClipboardItems;
  try {
    items = await navigator.clipboard.read();
  } catch {
    throw new Error("Hindi ko mabasa ang clipboard. Payagan ang access, o pindutin ang Ctrl+V (o ⌘V).");
  }
  const blobs: Blob[] = [];
  for (const item of items) {
    const type = item.types.find((t) => IMAGE.test(t));
    if (type) blobs.push(await item.getType(type));
  }
  if (!blobs.length) throw new Error("Walang screenshot sa clipboard. Kumuha muna ng screenshot, tapos subukan ulit.");
  return blobs.map(named);
}
