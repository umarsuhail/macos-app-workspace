import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { images, projects } from "@/db/schema";
import { HttpError, cleanName, isUniqueViolation, route } from "../shared";

export const GET = route(async (_request, _params, owner) => {
  const rows = await getDb()
    .select({
      id: projects.id,
      name: projects.name,
      createdAt: projects.createdAt,
      imageCount: sql<number>`count(${images.id})`,
      totalSize: sql<number>`coalesce(sum(${images.size}), 0)`,
    })
    .from(projects)
    .leftJoin(images, eq(images.projectId, projects.id))
    .where(eq(projects.ownerId, owner))
    .groupBy(projects.id)
    .orderBy(projects.name);
  return Response.json({ projects: rows });
});

export const POST = route(async (request, _params, owner) => {
  const body = (await request.json().catch(() => ({}))) as { name?: unknown };
  const project = { id: crypto.randomUUID(), ownerId: owner, name: cleanName(body.name, "project name"), createdAt: Date.now() };
  try {
    await getDb().insert(projects).values(project);
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, `You already have a project called "${project.name}".`);
    throw error;
  }
  return Response.json({ project: { id: project.id, name: project.name, createdAt: project.createdAt, imageCount: 0, totalSize: 0 } }, { status: 201 });
});
