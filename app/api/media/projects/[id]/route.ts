import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { images, projects } from "@/db/schema";
import { deleteFiles } from "@/lib/server/storage";
import { HttpError, cleanName, isUniqueViolation, route } from "../../shared";

type Params = { id: string };

export const PATCH = route<Params>(async (request, { id }, owner) => {
  const body = (await request.json().catch(() => ({}))) as { name?: unknown };
  const name = cleanName(body.name, "project name");
  try {
    const updated = await getDb().update(projects).set({ name }).where(and(eq(projects.id, id), eq(projects.ownerId, owner))).returning({ id: projects.id });
    if (!updated.length) throw new HttpError(404, "That project doesn't exist.");
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, `You already have a project called "${name}".`);
    throw error;
  }
  return Response.json({ name });
});

export const DELETE = route<Params>(async (_request, { id }, owner) => {
  const db = getDb();
  const [project] = await db.select({ id: projects.id }).from(projects).where(and(eq(projects.id, id), eq(projects.ownerId, owner)));
  if (!project) throw new HttpError(404, "That project doesn't exist.");

  const rows = await db.select({ key: images.key }).from(images).where(eq(images.projectId, id));
  await db.batch([db.delete(images).where(eq(images.projectId, id)), db.delete(projects).where(eq(projects.id, id))]);

  // Rows go first: if this step fails, the worst case is unused files rather than
  // the app listing images that no longer exist.
  const keys = rows.map(row => row.key);
  await deleteFiles(keys);
  return Response.json({ deleted: keys.length });
});
