// Image ⇄ Base64 conversion. Bytes are carried over exactly as they are: images are
// never decoded, resized or re-encoded, so decoding the output gives back the same file.

export type ImageType = { mime: string; ext: string; label: string };

const MAX_BYTES = 50 * 1024 * 1024;
// Longer text still copies and downloads in full; the box only shows the start of it.
export const DISPLAY_LIMIT = 200_000;

const ascii = (bytes: Uint8Array, start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
const startsWith = (bytes: Uint8Array, values: number[]) => values.every((value, index) => bytes[index] === value);

const TYPES: (ImageType & { matches: (bytes: Uint8Array) => boolean })[] = [
  { mime: "image/png", ext: "png", label: "PNG", matches: b => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  { mime: "image/jpeg", ext: "jpg", label: "JPEG", matches: b => startsWith(b, [0xff, 0xd8, 0xff]) },
  { mime: "image/gif", ext: "gif", label: "GIF", matches: b => ascii(b, 0, 6) === "GIF87a" || ascii(b, 0, 6) === "GIF89a" },
  { mime: "image/webp", ext: "webp", label: "WebP", matches: b => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP" },
  { mime: "image/avif", ext: "avif", label: "AVIF", matches: b => ascii(b, 4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(b, 8, 12)) },
  { mime: "image/bmp", ext: "bmp", label: "BMP", matches: b => ascii(b, 0, 2) === "BM" && b.length > 26 },
  { mime: "image/x-icon", ext: "ico", label: "ICO", matches: b => startsWith(b, [0, 0, 1, 0]) && b.length > 6 },
  { mime: "image/tiff", ext: "tiff", label: "TIFF", matches: b => startsWith(b, [0x49, 0x49, 0x2a, 0]) || startsWith(b, [0x4d, 0x4d, 0, 0x2a]) },
  { mime: "image/svg+xml", ext: "svg", label: "SVG", matches: b => {
    const head = new TextDecoder().decode(b.subarray(0, 2048)).replace(/^﻿/, "").trimStart();
    return /^<svg[\s>]/i.test(head) || (/^<(\?xml|!--|!doctype)/i.test(head) && /<svg[\s>]/i.test(head));
  } },
];

export const SUPPORTED_LABELS = TYPES.map(type => type.label).join(", ");

export function detectImage(bytes: Uint8Array): ImageType | undefined {
  const found = TYPES.find(type => type.matches(bytes));
  return found && { mime: found.mime, ext: found.ext, label: found.label };
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export type Encoded = { name: string; type: ImageType; size: number; base64: string };

// FileReader does the Base64 work natively, which stays fast for large images.
function readBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error("The file couldn't be read."));
    reader.readAsDataURL(blob);
  });
}

export async function encodeFile(file: File): Promise<Encoded> {
  if (file.size > MAX_BYTES) throw new Error(`That file is ${formatSize(file.size)}. Images up to ${formatSize(MAX_BYTES)} can be converted.`);
  // The type comes from the file's own bytes, since names and browser-reported types can be wrong.
  const head = new Uint8Array(await file.slice(0, 2048).arrayBuffer());
  const type = detectImage(head);
  if (!type) throw new Error(`“${file.name}” isn't a supported image. Supported: ${SUPPORTED_LABELS}.`);
  return { name: file.name, type, size: file.size, base64: await readBase64(file) };
}

export type Format = "dataurl" | "base64" | "css" | "html" | "markdown";
export const FORMATS: { id: Format; label: string }[] = [
  { id: "dataurl", label: "Data URL" },
  { id: "base64", label: "Base64" },
  { id: "css", label: "CSS" },
  { id: "html", label: "HTML" },
  { id: "markdown", label: "Markdown" },
];

export const dataUrl = (mime: string, base64: string) => `data:${mime};base64,${base64}`;

export function formatOutput(format: Format, mime: string, base64: string) {
  const url = dataUrl(mime, base64);
  switch (format) {
    case "dataurl": return url;
    case "base64": return base64;
    case "css": return `background-image: url("${url}");`;
    case "html": return `<img src="${url}" alt="">`;
    case "markdown": return `![](${url})`;
  }
}

export type Decoded = { ok: true; bytes: Uint8Array; base64: string; type: ImageType } | { ok: false; error: string };

const DATA_URL = /data:([\w.+-]+\/[\w.+-]+)?((?:;[\w-]+=[^;,]*)*)(;base64)?,([^"')\s]*)/i;

// Accepts raw Base64 (standard or URL-safe, with or without padding and line breaks),
// a data: URL, or text that contains one, such as an <img> tag or a CSS rule.
export function decodeInput(text: string): Decoded | null {
  const input = text.trim();
  if (!input) return null;

  let payload = input, declared: string | undefined;
  const match = DATA_URL.exec(input);
  if (match) {
    if (!match[3]) return { ok: false, error: "This data URL isn't Base64-encoded. Only “;base64,” data URLs can be decoded." };
    declared = match[1]?.toLowerCase();
    payload = match[4];
    try { payload = decodeURIComponent(payload); } catch { /* Kept as is; validated below. */ }
  } else if (/^data:/i.test(input)) {
    return { ok: false, error: "This data URL is incomplete. It needs a comma before the Base64 data." };
  }

  const clean = payload.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  const invalid = clean.replace(/=+$/, "").search(/[^A-Za-z0-9+/]/);
  if (invalid >= 0) return { ok: false, error: `“${clean[invalid]}” at position ${invalid + 1} isn't a Base64 character.` };
  const unpadded = clean.replace(/=+$/, "");
  if (!unpadded) return { ok: false, error: "There's no Base64 data to decode." };
  if (unpadded.length % 4 === 1) return { ok: false, error: "The Base64 data is incomplete: it looks cut off at the end." };
  const base64 = unpadded + "=".repeat((4 - (unpadded.length % 4)) % 4);

  let bytes: Uint8Array;
  try { bytes = fromBase64(base64); } catch { return { ok: false, error: "This isn't valid Base64." }; }

  const type = detectImage(bytes) ?? (declared ? TYPES.find(item => item.mime === declared) : undefined);
  if (!type) {
    const hint = declared && !declared.startsWith("image/") ? ` The data URL says it's ${declared}.` : "";
    return { ok: false, error: `This decodes to ${formatSize(bytes.length)} that isn't a supported image.${hint} Supported: ${SUPPORTED_LABELS}.` };
  }
  return { ok: true, bytes, base64, type: { mime: type.mime, ext: type.ext, label: type.label } };
}

function fromBase64(base64: string) {
  const native = (Uint8Array as unknown as { fromBase64?: (value: string) => Uint8Array }).fromBase64;
  if (native) return native(base64);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const stem = (name: string) => name.replace(/\.[^.]+$/, "") || "image";
