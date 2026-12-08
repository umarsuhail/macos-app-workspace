import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { images } from "@/db/schema";
import { getFile } from "@/lib/server/storage";
import { HttpError, browserRoute } from "../../../shared";

type Params = { id: string };

// Loaded by <img> tags, which can't send the custom header, so this checks the owner only.
export const GET = browserRoute<Params>(async (request, { id }, owner) => {
  const [image] = await getDb().select({ key: images.key, name: images.name, contentType: images.contentType }).from(images).where(and(eq(images.id, id), eq(images.ownerId, owner)));
  if (!image) throw new HttpError(404, "That image doesn't exist.");

  const file = await getFile(image.key);
  if (!file) throw new HttpError(404, "That image's file is missing from storage.");

  const headers = new Headers({
    "content-type": image.contentType,
    etag: file.etag,
    "cache-control": "private, max-age=3600",
    "x-content-type-options": "nosniff",
    "cross-origin-resource-policy": "same-origin",
  });
  if (new URL(request.url).searchParams.has("download")) headers.set("content-disposition", `attachment; filename*=UTF-8''${encodeURIComponent(image.name)}`);
  if (request.headers.get("if-none-match") === file.etag) return new Response(null, { status: 304, headers });
  headers.set("content-length", String(file.size));
  // The original bytes, exactly as uploaded.
  return new Response(file.body(), { headers });
});
