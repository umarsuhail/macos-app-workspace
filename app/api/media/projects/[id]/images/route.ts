import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { images } from "@/db/schema";
import { deleteFiles, putFile } from "@/lib/server/storage";
import { imageSize } from "../../../image-info";
import { HttpError, MAX_IMAGE_BYTES, cleanName, detectImage, publicFields, requireProject, route, toPublic } from "../../../shared";

type Params = { id: string };
const PAGE_SIZE = 60;

const rowid = sql`${images}.rowid`;
const SORTS: Record<string, SQL[]> = {
  newest: [desc(images.createdAt), desc(rowid)],
  oldest: [asc(images.createdAt), asc(rowid)],
  name: [sql`${images.name} COLLATE NOCASE`, asc(rowid)],
  largest: [desc(images.size), desc(rowid)],
  smallest: [asc(images.size), asc(rowid)],
};

const like = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

export const GET = route<Params>(async (request, { id }, owner) => {
  await requireProject(id, owner);
  const url = new URL(request.url);
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
  const query = url.searchParams.get("q")?.trim();
  const tag = url.searchParams.get("tag")?.trim();
  const favorites = url.searchParams.get("favorites") === "1";
  const order = SORTS[url.searchParams.get("sort") ?? "newest"] ?? SORTS.newest;
  const db = getDb();

  const rows = await db.select(publicFields).from(images)
    .where(and(
      eq(images.projectId, id),
      query ? sql`(${images.name} LIKE ${like(query)} ESCAPE '\\' OR ${images.tags} LIKE ${like(query)} ESCAPE '\\')` : undefined,
      // Tags can't contain quotes, so the quoted tag only matches a whole tag.
      tag ? sql`${images.tags} LIKE ${like(`"${tag}"`)} ESCAPE '\\'` : undefined,
      favorites ? eq(images.favorite, true) : undefined,
    ))
    .orderBy(...order)
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  const page = { images: rows.slice(0, PAGE_SIZE).map(toPublic), hasMore: rows.length > PAGE_SIZE };
  if (offset) return Response.json(page);

  // The first page also carries the project's tags and how many favorites it has.
  const all = await db.select({ tags: images.tags, favorite: images.favorite }).from(images).where(eq(images.projectId, id));
  const counts = new Map<string, { name: string; count: number }>();
  for (const row of all) {
    for (const name of toPublic({ ...row, tags: row.tags }).tags) {
      const entry = counts.get(name.toLowerCase()) ?? { name, count: 0 };
      entry.count++;
      counts.set(name.toLowerCase(), entry);
    }
  }
  const tags = [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return Response.json({ ...page, tags, favorites: all.filter(row => row.favorite).length });
});

export const POST = route<Params>(async (request, { id }, owner) => {
  await requireProject(id, owner);

  const buffer = await request.arrayBuffer();
  if (buffer.byteLength > MAX_IMAGE_BYTES) throw new HttpError(413, "Images can be up to 25 MB.");
  const bytes = new Uint8Array(buffer);
  const kind = detectImage(bytes.subarray(0, 32));
  if (!kind) throw new HttpError(415, "Only JPG, PNG, GIF, WebP and AVIF images can be uploaded.");

  const hash = Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex");
  const db = getDb();
  const [existing] = await db.select(publicFields).from(images).where(and(eq(images.projectId, id), eq(images.hash, hash))).limit(1);
  if (existing) return Response.json({ image: toPublic(existing), duplicate: true });

  let rawName = "";
  try { rawName = decodeURIComponent(request.headers.get("x-file-name") ?? ""); } catch { /* Falls back to a default name below. */ }

  const imageId = crypto.randomUUID();
  const key = `projects/${id}/${imageId}${kind.extension}`;
  const size = imageSize(bytes.subarray(0, 1 << 17));
  const image = {
    id: imageId, projectId: id, ownerId: owner, name: cleanName(rawName || `image${kind.extension}`, "file name"), key,
    contentType: kind.type, size: buffer.byteLength, createdAt: Date.now(),
    width: size?.width ?? null, height: size?.height ?? null, favorite: false, tags: "[]", hash,
  };

  await putFile(key, bytes);
  try {
    await db.insert(images).values(image);
  } catch (error) {
    await deleteFiles([key]);
    throw error;
  }
  return Response.json({ image: toPublic(image), duplicate: false }, { status: 201 });
});
