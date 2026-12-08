import { HttpError, apiRoute } from "@/lib/server/api";

export { HttpError, isUniqueViolation } from "@/lib/server/api";

export const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_NAME_LENGTH = 120;

export const route = apiRoute("x-media-client", "the Media Library");
// For the file route, which <img> tags load without the custom header.
export const browserRoute = apiRoute(null, "the Media Library");

export function cleanName(value: unknown, label: string) {
  const name = typeof value === "string" ? value.replace(/[\p{Cc}/\\]/gu, " ").replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH) : "";
  if (!name) throw new HttpError(400, `Enter a ${label}.`);
  return name;
}

// Decided from the file's own bytes, so a renamed file can't pass as an image.
// SVG is left out on purpose: it can carry scripts.
const IMAGE_TYPES: { type: string; extension: string; matches: (bytes: Uint8Array) => boolean }[] = [
  { type: "image/jpeg", extension: ".jpg", matches: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { type: "image/png", extension: ".png", matches: b => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => b[index] === value) },
  { type: "image/gif", extension: ".gif", matches: b => ascii(b, 0, 6) === "GIF87a" || ascii(b, 0, 6) === "GIF89a" },
  { type: "image/webp", extension: ".webp", matches: b => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP" },
  { type: "image/avif", extension: ".avif", matches: b => ascii(b, 4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(b, 8, 12)) },
];
const ascii = (bytes: Uint8Array, start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
export const detectImage = (bytes: Uint8Array) => IMAGE_TYPES.find(type => type.matches(bytes));
