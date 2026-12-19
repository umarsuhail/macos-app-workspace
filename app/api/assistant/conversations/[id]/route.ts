import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { aiConversations, aiMessages } from "@/db/schema";
import { isProviderId } from "@/apps/assistant/providers";
import { attachmentInfo, attachmentsFor, deleteAttachmentFiles } from "../../attachments";
import { HttpError, readJson, route, withoutOwner } from "../../shared";
import { ownedConversation } from "./owned";

type Params = { id: string };

export const GET = route<Params>(async (_request, { id }, owner) => {
  const conversation = withoutOwner(await ownedConversation(id, owner));
  const rows = await getDb().select().from(aiMessages).where(eq(aiMessages.conversationId, id)).orderBy(asc(aiMessages.createdAt));
  const files = await attachmentsFor(rows.filter(row => row.role === "user").map(row => row.id));
  const messages = rows.map(row => ({ ...row, attachments: (files.get(row.id) ?? []).map(attachmentInfo) }));
  return Response.json({ conversation, messages });
});

export const PATCH = route<Params>(async (request, { id }, owner) => {
  await ownedConversation(id, owner);
  const body = await readJson<{ title: string; provider: string; model: string }>(request);
  const change: Partial<typeof aiConversations.$inferInsert> = {};
  if (body.title !== undefined) {
    const title = typeof body.title === "string" ? body.title.replace(/\s+/g, " ").trim().slice(0, 120) : "";
    if (!title) throw new HttpError(400, "Enter a title.");
    change.title = title;
  }
  if (body.provider !== undefined) {
    if (!isProviderId(body.provider)) throw new HttpError(400, "Unknown provider.");
    change.provider = body.provider;
  }
  if (body.model !== undefined) {
    if (typeof body.model !== "string" || !body.model.trim()) throw new HttpError(400, "Choose a model.");
    change.model = body.model.trim().slice(0, 120);
  }
  if (Object.keys(change).length) await getDb().update(aiConversations).set(change).where(eq(aiConversations.id, id));
  return Response.json({ ok: true });
});

export const DELETE = route<Params>(async (_request, { id }, owner) => {
  await ownedConversation(id, owner);
  const db = getDb();
  const ids = await db.select({ id: aiMessages.id }).from(aiMessages).where(eq(aiMessages.conversationId, id));
  await deleteAttachmentFiles(ids.map(row => row.id));
  await db.batch([db.delete(aiMessages).where(eq(aiMessages.conversationId, id)), db.delete(aiConversations).where(eq(aiConversations.id, id))]);
  return Response.json({ ok: true });
});
