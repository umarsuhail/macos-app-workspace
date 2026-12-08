import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { images, projects } from "@/db/schema";
import { deleteFiles, putFile } from "@/lib/server/storage";
import { HttpError, MAX_IMAGE_BYTES, cleanName, detectImage, route } from "../../../shared";

type Params = { id: string };
const PAGE_SIZE = 60;

const publicFields = { id: images.id, projectId: images.projectId, name: images.name, contentType: images.contentType, size: images.size, createdAt: images.createdAt };

async function requireProject(id: string, owner: string) {
  const [project] = await getDb().select({ id: projects.id }).from(projects).where(and(eq(projects.id, id), eq(projects.ownerId, owner)));
  if (!project) throw new HttpError(404, "That project doesn't exist.");
}

export const GET = route<Params>(async (request, { id }, owner) => {
  await requireProject(id, owner);
  const url = new URL(request.url);
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
  const query = url.searchParams.get("q")?.trim();
  const pattern = query ? `%${query.replace(/[\\%_]/g, "\\$&")}%` : null;
  const rows = await getDb().select(publicFields).from(images)
    .where(and(eq(images.projectId, id), pattern ? sql`${images.name} LIKE ${pattern} ESCAPE '\\'` : undefined))
    .orderBy(desc(images.createdAt), images.id)
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  return Response.json({ images: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE });
});

export const POST = route<Params>(async (request, { id }, owner) => {
  await requireProject(id, owner);

  const buffer = await request.arrayBuffer();
  if (buffer.byteLength > MAX_IMAGE_BYTES) throw new HttpError(413, "Images can be up to 25 MB.");
  const kind = detectImage(new Uint8Array(buffer, 0, Math.min(32, buffer.byteLength)));
  if (!kind) throw new HttpError(415, "Only JPG, PNG, GIF, WebP and AVIF images can be uploaded.");

  let rawName = "";
  try { rawName = decodeURIComponent(request.headers.get("x-file-name") ?? ""); } catch { /* Falls back to a default name below. */ }

  const imageId = crypto.randomUUID();
  const key = `projects/${id}/${imageId}${kind.extension}`;
  const image = { id: imageId, projectId: id, ownerId: owner, name: cleanName(rawName || `image${kind.extension}`, "file name"), key, contentType: kind.type, size: buffer.byteLength, createdAt: Date.now() };

  await putFile(key, new Uint8Array(buffer));
  try {
    await getDb().insert(images).values(image);
  } catch (error) {
    await deleteFiles([key]);
    throw error;
  }
  return Response.json({ image: { id: image.id, projectId: id, name: image.name, contentType: kind.type, size: image.size, createdAt: image.createdAt } }, { status: 201 });
});
