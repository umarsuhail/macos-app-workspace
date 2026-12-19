// The optional shrink step: resizes and re-encodes an image in the browser before it
// is turned into Base64. Off by default, so files keep their exact bytes.
import { fitWithin } from "./convert";

export type ShrinkFormat = "same" | "image/webp" | "image/jpeg" | "image/png" | "image/avif";
export type ShrinkSettings = { enabled: boolean; maxSide: number; format: ShrinkFormat; quality: number };
export type Shrunk = { blob: Blob; mime: string; width: number; height: number };

export const DEFAULT_SHRINK: ShrinkSettings = { enabled: false, maxSide: 1024, format: "image/webp", quality: .82 };
export const SHRINK_FORMATS: { id: ShrinkFormat; label: string }[] = [
  { id: "image/webp", label: "WebP" }, { id: "image/avif", label: "AVIF" }, { id: "image/jpeg", label: "JPEG" }, { id: "image/png", label: "PNG" }, { id: "same", label: "Same as the file" },
];
// Formats a canvas can write; anything else is written as PNG.
const WRITABLE = new Set(["image/webp", "image/jpeg", "image/png", "image/avif"]);

const supported = new Map<string, Promise<boolean>>();
// Browsers quietly write PNG for a type they can't encode, so this checks what came back.
export function canWrite(mime: string) {
  if (!supported.has(mime)) {
    supported.set(mime, new OffscreenCanvas(1, 1).convertToBlob({ type: mime }).then(blob => blob.type === mime).catch(() => false));
  }
  return supported.get(mime)!;
}

export async function shrink(source: Blob, sourceMime: string, settings: ShrinkSettings): Promise<Shrunk> {
  const bitmap = await createImageBitmap(source);
  const size = settings.maxSide > 0 ? fitWithin(bitmap.width, bitmap.height, settings.maxSide) : { width: bitmap.width, height: bitmap.height };
  let mime = settings.format === "same" ? sourceMime : settings.format;
  if (!WRITABLE.has(mime) || !(await canWrite(mime))) mime = "image/png";
  const canvas = new OffscreenCanvas(size.width, size.height);
  const context = canvas.getContext("2d")!;
  // JPEG has no transparency, so see-through parts become white rather than black.
  if (mime === "image/jpeg") { context.fillStyle = "#fff"; context.fillRect(0, 0, size.width, size.height); }
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  const blob = await canvas.convertToBlob({ type: mime, quality: settings.quality });
  return { blob, mime: blob.type || mime, ...size };
}
