// Getting screenshots out of the clipboard (Ctrl+V / ⌘V, or the "I-paste" button).

const IMAGE = /^image\/(png|jpe?g|webp|gif|bmp)$/i;

const stamp = () => {
  const timestampDate = new Date();
  const padTwoDigits = (value: number) => String(value).padStart(2, "0");
  return `${timestampDate.getFullYear()}${padTwoDigits(timestampDate.getMonth() + 1)}${padTwoDigits(timestampDate.getDate())}-${padTwoDigits(timestampDate.getHours())}${padTwoDigits(timestampDate.getMinutes())}${padTwoDigits(timestampDate.getSeconds())}`;
};

/** Pasted images often arrive as "image.png"; give them a readable, unique name. */
function named(blob: Blob, fileIndex: number): File {
  const fileExtension = (blob.type.split("/")[1] || "png").replace("jpeg", "jpg");
  const original = blob instanceof File ? blob.name : "";
  const generic = !original || /^image\.(png|jpe?g|gif|webp)$/i.test(original);
  return new File(
    [blob],
    generic ? `screenshot-${stamp()}${fileIndex ? `-${fileIndex + 1}` : ""}.${fileExtension}` : original,
    { type: blob.type },
  );
}

/** Image files in a paste or drop event (empty when it holds only text). */
export function imagesFromDataTransfer(data: DataTransfer | null): File[] {
  if (!data) return [];
  const files: File[] = [];
  for (const item of Array.from(data.items ?? [])) {
    if (item.kind === "file" && IMAGE.test(item.type)) {
      const file = item.getAsFile();
      if (file) files.push(file);
    }
  }
  if (!files.length) for (const file of Array.from(data.files ?? [])) if (IMAGE.test(file.type)) files.push(file);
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
    const imageType = item.types.find((itemType) => IMAGE.test(itemType));
    if (imageType) blobs.push(await item.getType(imageType));
  }
  if (!blobs.length) throw new Error("Walang screenshot sa clipboard. Kumuha muna ng screenshot, tapos subukan ulit.");
  return blobs.map(named);
}
