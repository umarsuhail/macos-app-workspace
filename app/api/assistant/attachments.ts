import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { aiAttachments } from "@/db/schema";
import { deleteFiles, getFile, putFile } from "@/lib/server/storage";
import type { AttachmentInfo, AttachmentKind, CheckedAttachment } from "@/apps/assistant/payload";

type Row = typeof aiAttachments.$inferSelect;
const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp" };

export const attachmentInfo = (row: Row): AttachmentInfo => ({ id: row.id, name: row.name, kind: row.kind as AttachmentKind, contentType: row.contentType, size: row.size });

// Images go to storage under a key the server makes; text files stay in the table.
export async function saveAttachments(owner: string, messageId: string, attachments: CheckedAttachment[]) {
  const rows: Row[] = [];
  for (const item of attachments) {
    const id = crypto.randomUUID();
    const key = item.kind === "image" ? `assistant/${id}.${EXTENSIONS[item.contentType] ?? "bin"}` : null;
    if (item.kind === "image") await putFile(key!, item.bytes);
    rows.push({ id, ownerId: owner, messageId, name: item.name, kind: item.kind, contentType: item.contentType, size: item.size, key, text: item.kind === "text" ? item.text : null, createdAt: Date.now() });
  }
  if (rows.length) await getDb().insert(aiAttachments).values(rows);
  return rows;
}

export async function attachmentsFor(messageIds: string[]) {
  const byMessage = new Map<string, Row[]>();
  if (!messageIds.length) return byMessage;
  const rows = await getDb().select().from(aiAttachments).where(inArray(aiAttachments.messageId, messageIds)).orderBy(aiAttachments.createdAt);
  for (const row of rows) byMessage.set(row.messageId, [...(byMessage.get(row.messageId) ?? []), row]);
  return byMessage;
}

export async function readImage(row: Row) {
  const file = row.key ? await getFile(row.key) : null;
  if (!file) return null;
  return Buffer.from(await new Response(file.body()).arrayBuffer()).toString("base64");
}

// The rows go with their messages (the foreign key cascades); this removes the image files.
export async function deleteAttachmentFiles(messageIds: string[]) {
  if (!messageIds.length) return;
  const rows = await getDb().select({ key: aiAttachments.key }).from(aiAttachments).where(inArray(aiAttachments.messageId, messageIds));
  await deleteFiles(rows.map(row => row.key).filter((key): key is string => !!key));
}
