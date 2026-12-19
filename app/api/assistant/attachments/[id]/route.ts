import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { aiAttachments } from "@/db/schema";
import { apiRoute, HttpError } from "@/lib/server/api";
import { getFile } from "@/lib/server/storage";

type Params = { id: string };

// Loaded by <img> tags, which can't send the custom header, so this checks the owner only.
const browserRoute = apiRoute(null, "the Assistant");

export const GET = browserRoute<Params>(async (request, { id }, owner) => {
  const [attachment] = await getDb().select().from(aiAttachments).where(and(eq(aiAttachments.id, id), eq(aiAttachments.ownerId, owner)));
  if (!attachment) throw new HttpError(404, "That attachment doesn't exist.");
  const headers = new Headers({ "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff", "cross-origin-resource-policy": "same-origin" });
  if (new URL(request.url).searchParams.has("download")) headers.set("content-disposition", `attachment; filename*=UTF-8''${encodeURIComponent(attachment.name)}`);
  if (attachment.kind === "text") {
    headers.set("content-type", "text/plain; charset=utf-8");
    return new Response(attachment.text ?? "", { headers });
  }
  const file = attachment.key ? await getFile(attachment.key) : null;
  if (!file) throw new HttpError(404, "That image's file is missing from storage.");
  headers.set("content-type", attachment.contentType);
  headers.set("etag", file.etag);
  if (request.headers.get("if-none-match") === file.etag) return new Response(null, { status: 304, headers });
  headers.set("content-length", String(file.size));
  return new Response(file.body(), { headers });
});
