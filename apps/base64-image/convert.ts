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

export function readBlobBase64(blob: Blob) { return readBase64(blob); }

export async function encodeFile(file: File): Promise<Encoded> {
  if (file.size > MAX_BYTES) throw new Error(`That file is ${formatSize(file.size)}. Images up to ${formatSize(MAX_BYTES)} can be converted.`);
  // The type comes from the file's own bytes, since names and browser-reported types can be wrong.
  const head = new Uint8Array(await file.slice(0, 2048).arrayBuffer());
  const type = detectImage(head);
  if (!type) throw new Error(`“${file.name}” isn't a supported image. Supported: ${SUPPORTED_LABELS}.`);
  return { name: file.name, type, size: file.size, base64: await readBase64(file) };
}

export type Format = "dataurl" | "base64" | "css" | "cssclass" | "html" | "react" | "markdown" | "json" | "js" | "favicon" | "base64url" | "wrapped";
export const FORMATS: { id: Format; label: string; title: string }[] = [
  { id: "dataurl", label: "Data URL", title: "The data: URL on its own" },
  { id: "base64", label: "Base64", title: "Only the Base64 text" },
  { id: "css", label: "CSS", title: "A background-image declaration" },
  { id: "cssclass", label: "CSS class", title: "A class named after the file, with the image's width and height" },
  { id: "html", label: "HTML", title: "An <img> tag with alt text, width and height" },
  { id: "react", label: "React", title: "A JSX <img> element with width and height" },
  { id: "markdown", label: "Markdown", title: "A Markdown image" },
  { id: "json", label: "JSON", title: "Name, type, size and data URL as JSON" },
  { id: "js", label: "JavaScript", title: "An exported constant named after the file" },
  { id: "favicon", label: "Favicon", title: "A <link rel=\"icon\"> tag for a page's head" },
  { id: "base64url", label: "Base64URL", title: "URL-safe Base64 without padding, as used in JWTs and URLs" },
  { id: "wrapped", label: "76-char lines", title: "Base64 wrapped at 76 characters, as email and PEM files expect" },
];

// What an output is made from. compactUrl, when set, is used in place of the Base64
// data URL: the smaller URL-encoded form an SVG can take.
export type OutputSource = { name: string; mime: string; base64: string; width?: number; height?: number; compactUrl?: string };

export const dataUrl = (mime: string, base64: string) => `data:${mime};base64,${base64}`;

const words = (name: string) => stem(name).split(/[^A-Za-z0-9]+/).filter(Boolean);
export function identifierFor(name: string) {
  const parts = words(name.startsWith(".") && !name.slice(1).includes(".") ? "" : name);
  const camel = parts.map((part, index) => (index ? part[0].toUpperCase() + part.slice(1) : part[0].toLowerCase() + part.slice(1))).join("");
  if (!camel) return "image";
  return /^\d/.test(camel) ? `image${camel[0].toUpperCase()}${camel.slice(1)}` : camel;
}
function classNameFor(name: string) {
  const slug = words(name).join("-").toLowerCase();
  return !slug ? "image" : /^\d/.test(slug) ? `img-${slug}` : slug;
}
const altFor = (name: string) => stem(name).replace(/"/g, "'");

export function formatOutput(format: Format, source: OutputSource, names = { identifier: identifierFor(source.name), className: classNameFor(source.name) }) {
  const url = source.compactUrl ?? dataUrl(source.mime, source.base64);
  const sized = source.width && source.height;
  switch (format) {
    case "dataurl": return url;
    case "base64": return source.base64;
    case "css": return `background-image: url("${url}");`;
    case "cssclass": return `.${names.className} {\n  background-image: url("${url}");${sized ? `\n  width: ${source.width}px;\n  height: ${source.height}px;` : ""}\n}`;
    case "html": return `<img src="${url}" alt="${altFor(source.name)}"${sized ? ` width="${source.width}" height="${source.height}"` : ""}>`;
    case "react": return `<img src="${url}" alt="${altFor(source.name)}"${sized ? ` width={${source.width}} height={${source.height}}` : ""} />`;
    case "markdown": return `![${stem(source.name).replace(/[[\]]/g, "")}](${url})`;
    case "json": return JSON.stringify({ name: source.name, type: source.mime, ...(sized ? { width: source.width, height: source.height } : {}), dataUrl: url }, null, 2);
    case "js": return `export const ${names.identifier} = ${JSON.stringify(url)};`;
    case "favicon": return `<link rel="icon" type="${source.mime}" href="${url}">`;
    case "base64url": return source.base64.replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
    case "wrapped": return source.base64.match(/.{1,76}/g)?.join("\n") ?? "";
  }
}

// Several images in one piece of text, shaped by the format: a JSON array, one export
// per image, classes and tags one after another. Names that repeat get a number.
export function combineOutputs(format: Format, sources: OutputSource[]) {
  if (format === "json") return `[\n${sources.map(source => formatOutput("json", source).replace(/^/gm, "  ")).join(",\n")}\n]`;
  const used = new Map<string, number>();
  const unique = (name: string) => { const count = (used.get(name) ?? 0) + 1; used.set(name, count); return count === 1 ? name : `${name}${count}`; };
  const usedClasses = new Map<string, number>();
  const uniqueClass = (name: string) => { const count = (usedClasses.get(name) ?? 0) + 1; usedClasses.set(name, count); return count === 1 ? name : `${name}-${count}`; };
  const parts = sources.map(source => formatOutput(format, source, { identifier: unique(identifierFor(source.name)), className: uniqueClass(classNameFor(source.name)) }));
  return parts.join(format === "js" || format === "favicon" ? "\n" : "\n\n");
}

// The smallest data URL an SVG can have: its own text, minimally percent-encoded. It
// works in CSS, HTML and Markdown, and is usually about a third smaller than Base64.
export function svgDataUrl(svg: string) {
  let body = svg.replace(/^\uFEFF/, "").trim().replace(/\s+/g, " ").replace(/>\s+</g, "><");
  if (!body.includes("'")) body = body.replace(/"/g, "'");
  return `data:image/svg+xml,${body.replace(/[\r\n%#()<>?[\\\]^`{|}"]/g, character => encodeURIComponent(character))}`;
}

export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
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

// Every Base64 image inside a piece of text, such as a CSS file or a page's HTML, in the
// order they appear and once each. skipped counts data URLs that aren't images.
export function findDataUrls(text: string): { images: Extract<Decoded, { ok: true }>[]; skipped: number } {
  const images: Extract<Decoded, { ok: true }>[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const match of text.matchAll(new RegExp(DATA_URL.source, "gi"))) {
    const result = decodeInput(match[0]);
    if (!result?.ok) { skipped++; continue; }
    if (seen.has(result.base64)) continue;
    seen.add(result.base64);
    images.push(result);
  }
  return { images, skipped };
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
