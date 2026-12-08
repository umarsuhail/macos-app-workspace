import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { aiConversations, aiMessages } from "@/db/schema";
import { isProviderId, providerById } from "@/apps/assistant/providers";
import { getApiKey, streamReply, type ChatTurn } from "../../../providers";
import { HttpError, NEW_TITLE, readJson, route } from "../../../shared";
import { ownedConversation } from "../owned";

const MAX_MESSAGE_CHARS = 200_000;
// The oldest turns are left out once the history is longer than this, so a long chat
// still fits the smallest context window of the three providers.
const MAX_HISTORY_CHARS = 400_000;

type Params = { id: string };
type Body = { content: string; provider: string; model: string; retry: boolean };

function titleFrom(text: string) {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > 60 ? `${line.slice(0, 57).trimEnd()}…` : line || NEW_TITLE;
}

function trimHistory(turns: ChatTurn[]) {
  let total = 0, start = turns.length;
  while (start > 0 && total + turns[start - 1].content.length <= MAX_HISTORY_CHARS) total += turns[--start].content.length;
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

  let userMessage: typeof aiMessages.$inferSelect | null = null;
  if (body.retry) {
    const [last] = await db.select().from(aiMessages).where(eq(aiMessages.conversationId, id)).orderBy(desc(aiMessages.createdAt)).limit(1);
    if (!last) throw new HttpError(400, "There is nothing to retry.");
    if (last.role === "assistant") await db.delete(aiMessages).where(eq(aiMessages.id, last.id));
  } else {
    const content = typeof body.content === "string" ? body.content.trim() : "";
    if (!content) throw new HttpError(400, "Type a message first.");
    if (content.length > MAX_MESSAGE_CHARS) throw new HttpError(400, "That message is too long.");
    userMessage = { id: crypto.randomUUID(), conversationId: id, role: "user", content, provider: null, model: null, status: "done", createdAt: Date.now() };
    await db.insert(aiMessages).values(userMessage);
  }

  const rows = await db.select().from(aiMessages).where(eq(aiMessages.conversationId, id)).orderBy(asc(aiMessages.createdAt));
  if (rows.at(-1)?.role !== "user") throw new HttpError(400, "There is nothing to answer.");
  // Failed replies hold an error message, not anything the assistant said.
  const history = trimHistory(rows.filter(row => row.status !== "error" && row.content).map(row => ({ role: row.role as ChatTurn["role"], content: row.content })));

  const change: Partial<typeof aiConversations.$inferInsert> = { provider, model, updatedAt: Date.now() };
  if (conversation.title === NEW_TITLE) change.title = titleFrom(rows.find(row => row.role === "user")!.content);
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
          for await (const piece of streamReply(provider, model, key, history, abort.signal)) {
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
