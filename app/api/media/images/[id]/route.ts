import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { images, projects } from "@/db/schema";
import { deleteFiles, moveFile } from "@/lib/server/storage";
import { HttpError, cleanName, cleanTags, route } from "../../shared";

type Params = { id: string };

async function requireImage(id: string, owner: string) {
  const [image] = await getDb().select().from(images).where(and(eq(images.id, id), eq(images.ownerId, owner)));
  if (!image) throw new HttpError(404, "That image doesn't exist.");
  return image;
}

export const PATCH = route<Params>(async (request, { id }, owner) => {
  const image = await requireImage(id, owner);
  const body = (await request.json().catch(() => ({}))) as { name?: unknown; projectId?: unknown; favorite?: unknown; tags?: unknown };
  const db = getDb();

  if (body.favorite !== undefined) {
    if (typeof body.favorite !== "boolean") throw new HttpError(400, "Favorite must be true or false.");
    await db.update(images).set({ favorite: body.favorite }).where(eq(images.id, id));
    return Response.json({ favorite: body.favorite });
  }

  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags)) throw new HttpError(400, "Tags must be a list.");
    const tags = cleanTags(body.tags);
    await db.update(images).set({ tags: JSON.stringify(tags) }).where(eq(images.id, id));
    return Response.json({ tags });
  }

  if (body.name !== undefined) {
    const name = cleanName(body.name, "file name");
    await db.update(images).set({ name }).where(eq(images.id, id));
    return Response.json({ name });
  }

  if (typeof body.projectId === "string") {
    const [target] = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.id, body.projectId), eq(projects.ownerId, owner)));
    if (!target) throw new HttpError(404, "That project doesn't exist.");
    if (target.id === image.projectId) return Response.json({ projectId: target.id });

    // The file moves to the new project's folder first; if the row update then fails,
    // it's moved back, so the row always points at a file that exists.
    const key = image.key.replace(`projects/${image.projectId}/`, `projects/${target.id}/`);
    try { await moveFile(image.key, key); } catch { throw new HttpError(404, "That image's file is missing from storage."); }
    try {
      await db.update(images).set({ projectId: target.id, key }).where(eq(images.id, id));
    } catch (error) {
      await moveFile(key, image.key).catch(() => undefined);
      throw error;
    }
    return Response.json({ projectId: target.id });
  }

  throw new HttpError(400, "Nothing to change.");
});

export const DELETE = route<Params>(async (_request, { id }, owner) => {
  const image = await requireImage(id, owner);
  await getDb().delete(images).where(eq(images.id, id));
  await deleteFiles([image.key]);
  return Response.json({ deleted: true });
});
