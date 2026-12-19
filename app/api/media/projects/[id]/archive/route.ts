import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { images } from "@/db/schema";
import { getFile } from "@/lib/server/storage";
import { HttpError, browserRoute, requireProject } from "../../../shared";
import { fitsZip, zipStream } from "../../../zip";

type Params = { id: string };

// Downloads chosen images (?ids=a,b) or the whole project as one ZIP of the original
// files. Opened as a link, which can't send the custom header, so it checks the owner.
export const GET = browserRoute<Params>(async (request, { id }, owner) => {
  const project = await requireProject(id, owner);
  const wanted = new URL(request.url).searchParams.get("ids")?.split(",").map(s => s.trim()).filter(Boolean);
  if (wanted && wanted.length > 5000) throw new HttpError(400, "Choose up to 5,000 images at a time.");
  const rows = await getDb().select({ id: images.id, name: images.name, key: images.key, size: images.size, createdAt: images.createdAt })
    .from(images)
    .where(and(eq(images.projectId, id), eq(images.ownerId, owner), wanted ? inArray(images.id, wanted) : undefined))
    .orderBy(asc(images.createdAt));
  if (!rows.length) throw new HttpError(404, wanted ? "Those images aren't in this project." : "This project has no images yet.");
  if (!fitsZip(rows.map(row => row.size))) throw new HttpError(413, "That's too much for one ZIP. Choose fewer images.");
  // Keeps the order the images were chosen in.
  if (wanted) rows.sort((a, b) => wanted.indexOf(a.id) - wanted.indexOf(b.id));

  const stream = zipStream(rows.map(row => ({
    name: row.name,
    date: new Date(row.createdAt),
    read: async () => {
      const file = await getFile(row.key);
      if (!file) throw new Error(`Missing file for image ${row.id}`);
      return new Uint8Array(await new Response(file.body()).arrayBuffer());
    },
  })));
  const filename = `${project.name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "images"}.zip`;
  return new Response(stream, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
});
