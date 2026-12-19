import { and, asc, desc, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { aiConversations, aiMessages } from "@/db/schema";
import { isProviderId, providerById } from "@/apps/assistant/providers";
import { checkAttachments, type Turn } from "@/apps/assistant/payload";
import { attachmentInfo, attachmentsFor, deleteAttachmentFiles, readImage, saveAttachments } from "../../../attachments";
import { getApiKey, streamReply } from "../../../providers";
import { HttpError, NEW_TITLE, readJson, route } from "../../../shared";
import { ownedConversation } from "../owned";

const MAX_MESSAGE_CHARS = 200_000;
// The oldest turns are left out once the history is longer than this, so a long chat
// still fits the smallest context window of the three providers.
const MAX_HISTORY_CHARS = 400_000;
// Only the most recent images are sent again; older ones are named instead.
const MAX_HISTORY_IMAGES = 20;
const MAX_INSTRUCTIONS_CHARS = 8_000;

type Params = { id: string };
type Body = { content: string; provider: string; model: string; retry: boolean; edit: string; attachments: unknown; instructions: string };
type Weighted = Turn & { weight: number; images: NonNullable<Turn["images"]> };

function titleFrom(text: string) {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > 60 ? `${line.slice(0, 57).trimEnd()}…` : line || NEW_TITLE;
}

function trimHistory<T extends Weighted>(turns: T[]) {
  let total = 0, start = turns.length;
  while (start > 0 && total + turns[start - 1].weight <= MAX_HISTORY_CHARS) total += turns[--start].weight;
  return turns.slice(Math.min(start, turns.length - 1));
}

// Sends the conversation, whoever wrote its earlier replies, to the chosen provider and
// streams the answer back as newline-delimited JSON events:
//   {type:"user", message}  {type:"delta", text}  {type:"done", message}
// The reply is saved when it finishes, fails or is stopped, even if the window closed.
export const POST = route<Params>(async (request, { id }, owner) => {
  const conversation = await ownedConversation(id, owner);
  const body = await readJson<Body>(request);
  if (!isProviderId(body.provider)) throw new HttpError(400, "Choose a provider.");
  const provider = body.provider;
  const model = typeof body.model === "string" && body.model.trim() ? body.model.trim().slice(0, 120) : providerById(provider)!.defaultModel;
  const db = getDb();
  const key = await getApiKey(owner, provider);
  const checked = checkAttachments(body.attachments);
  if ("error" in checked) throw new HttpError(400, checked.error);
  const instructions = typeof body.instructions === "string" ? body.instructions.slice(0, MAX_INSTRUCTIONS_CHARS) : "";

  let userMessage: (typeof aiMessages.$inferSelect & { attachments?: ReturnType<typeof attachmentInfo>[] }) | null = null;
  if (typeof body.edit === "string" && body.edit) {
    // Editing a sent message: it gets the new text, and everything after it goes.
    const [edited] = await db.select().from(aiMessages).where(and(eq(aiMessages.id, body.edit), eq(aiMessages.conversationId, id)));
    if (!edited || edited.role !== "user") throw new HttpError(404, "That message isn't in this chat any more.");
    const content = typeof body.content === "string" ? body.content.trim() : "";
    const kept = (await attachmentsFor([edited.id])).get(edited.id) ?? [];
    if (!content && !kept.length) throw new HttpError(400, "Type a message first.");
    if (content.length > MAX_MESSAGE_CHARS) throw new HttpError(400, "That message is too long.");
    const later = await db.select({ id: aiMessages.id }).from(aiMessages).where(and(eq(aiMessages.conversationId, id), gt(aiMessages.createdAt, edited.createdAt)));
    await deleteAttachmentFiles(later.map(row => row.id));
    if (later.length) await db.delete(aiMessages).where(and(eq(aiMessages.conversationId, id), gt(aiMessages.createdAt, edited.createdAt)));
    await db.update(aiMessages).set({ content }).where(eq(aiMessages.id, edited.id));
    userMessage = { ...edited, content, attachments: kept.map(attachmentInfo) };
  } else if (body.retry) {
    const [last] = await db.select().from(aiMessages).where(eq(aiMessages.conversationId, id)).orderBy(desc(aiMessages.createdAt)).limit(1);
    if (!last) throw new HttpError(400, "There is nothing to retry.");
    if (last.role === "assistant") await db.delete(aiMessages).where(eq(aiMessages.id, last.id));
  } else {
    const content = typeof body.content === "string" ? body.content.trim() : "";
    if (!content && !checked.attachments.length) throw new HttpError(400, "Type a message first.");
    if (content.length > MAX_MESSAGE_CHARS) throw new HttpError(400, "That message is too long.");
    const message = { id: crypto.randomUUID(), conversationId: id, role: "user", content, provider: null, model: null, status: "done", createdAt: Date.now() };
    await db.insert(aiMessages).values(message);
    const saved = await saveAttachments(owner, message.id, checked.attachments);
    userMessage = { ...message, attachments: saved.map(attachmentInfo) };
  }

  const rows = await db.select().from(aiMessages).where(eq(aiMessages.conversationId, id)).orderBy(asc(aiMessages.createdAt));
  if (rows.at(-1)?.role !== "user") throw new HttpError(400, "There is nothing to answer.");
  // Failed replies hold an error message, not anything the assistant said.
  const files = await attachmentsFor(rows.filter(row => row.role === "user").map(row => row.id));
  const kept = trimHistory(rows.filter(row => row.status !== "error" && (row.content || files.has(row.id))).map((row): Weighted & { id: string } => {
    const attached = files.get(row.id) ?? [];
    const texts = attached.filter(item => item.kind === "text").map(item => ({ name: item.name, text: item.text ?? "" }));
    return { role: row.role as Turn["role"], content: row.content, files: texts, images: [], weight: row.content.length + texts.reduce((sum, file) => sum + file.text.length, 0), id: row.id };
  }));
  let imagesLeft = MAX_HISTORY_IMAGES;
  for (const turn of [...kept].reverse()) {
    for (const image of (files.get(turn.id) ?? []).filter(item => item.kind === "image").reverse()) {
      const data = imagesLeft > 0 ? await readImage(image) : null;
      if (data) { turn.images.unshift({ contentType: image.contentType, data }); imagesLeft--; }
      else turn.content = `[The image ${image.name} was attached here.]\n\n${turn.content}`.trim();
    }
  }
  const history: Turn[] = kept.map(({ role, content, files: texts, images }) => ({ role, content, files: texts, images }));

  const change: Partial<typeof aiConversations.$inferInsert> = { provider, model, updatedAt: Date.now() };
  if (conversation.title === NEW_TITLE) {
    const first = rows.find(row => row.role === "user")!;
    change.title = titleFrom(first.content || (files.get(first.id) ?? []).map(item => item.name).join(", "));
  }
  await db.update(aiConversations).set(change).where(eq(aiConversations.id, id));

  const abort = new AbortController();
  const encoder = new TextEncoder();
  let text = "";
  let open = true;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: object) => {
        if (!open) return;
        try { controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`)); } catch { open = false; }
      };
      send({ type: "start", conversation: { title: change.title ?? conversation.title, provider, model }, ...(userMessage ? { user: userMessage } : {}) });

      // Not awaited: it keeps running, and saves the reply, even if the browser goes away.
      void (async () => {
        let status = "done";
        try {
          for await (const piece of streamReply(provider, model, key, history, instructions, abort.signal)) {
            text += piece;
            send({ type: "delta", text: piece });
          }
        } catch (error) {
          if (abort.signal.aborted) status = "stopped";
          else {
            status = text ? "stopped" : "error";
            const message = error instanceof HttpError ? error.message : `Couldn't reach ${providerById(provider)!.name}: ${error instanceof Error ? error.message : String(error)}`;
            if (!text) text = message;
            else send({ type: "warning", message });
            if (!(error instanceof HttpError)) console.error("Assistant stream error:", error);
          }
        }
        const reply = { id: crypto.randomUUID(), conversationId: id, role: "assistant", content: text, provider, model, status, createdAt: Math.max(Date.now(), (rows.at(-1)?.createdAt ?? 0) + 1) };
        if (reply.content || status !== "stopped") {
          await db.insert(aiMessages).values(reply);
          await db.update(aiConversations).set({ updatedAt: Date.now() }).where(eq(aiConversations.id, id));
        }
        send({ type: "done", message: reply });
        if (open) { open = false; controller.close(); }
      })().catch(error => {
        console.error("Assistant save error:", error);
        if (open) { open = false; try { controller.error(error); } catch { /* already closed */ } }
      });
    },
    cancel() {
      open = false;
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
});
