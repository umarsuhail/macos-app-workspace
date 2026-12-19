import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { images, projects } from "@/db/schema";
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

const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 40;

// Tags keep the case they were typed in; a second spelling of the same tag is dropped.
export function cleanTags(value: unknown) {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    const tag = item.replace(/[\p{Cc}"\\]/gu, " ").replace(/\s+/g, " ").trim().slice(0, MAX_TAG_LENGTH).trim();
    if (!tag || seen.has(tag.toLowerCase())) continue;
    seen.add(tag.toLowerCase());
    out.push(tag);
    if (out.length === MAX_TAGS) break;
  }
  return out;
}

export const parseTags = (value: string | null | undefined): string[] => {
  try {
    const parsed = JSON.parse(value ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
};

// What the browser sees of an image: everything but its storage key, hash and owner.
export const publicFields = {
  id: images.id, projectId: images.projectId, name: images.name, contentType: images.contentType, size: images.size,
  createdAt: images.createdAt, width: images.width, height: images.height, favorite: images.favorite, tags: images.tags,
};
export const toPublic = <T extends { tags: string }>(row: T) => {
  const { tags, ...rest } = row;
  const out = { ...rest, tags: parseTags(tags) } as Omit<T, "tags"> & { tags: string[] };
  for (const hidden of ["key", "hash", "ownerId"]) delete (out as Record<string, unknown>)[hidden];
  return out;
};

export async function requireProject(id: string, owner: string) {
  const [project] = await getDb().select({ id: projects.id, name: projects.name }).from(projects).where(and(eq(projects.id, id), eq(projects.ownerId, owner)));
  if (!project) throw new HttpError(404, "That project doesn't exist.");
  return project;
}
