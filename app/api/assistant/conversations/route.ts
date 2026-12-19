import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { aiConversations, aiMessages } from "@/db/schema";
import { searchSnippet } from "@/apps/assistant/payload";
import { isProviderId, providerById } from "@/apps/assistant/providers";
import { HttpError, NEW_TITLE, readJson, route, withoutOwner } from "../shared";



// With ?q= it finds chats whose title or any message contains the words, and says where.
export const GET = route(async (request, _params, owner) => {
  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 200);
  const db = getDb();
  if (!query) {
    const rows = await db.select().from(aiConversations).where(eq(aiConversations.ownerId, owner)).orderBy(desc(aiConversations.updatedAt)).limit(500);
    return Response.json({ conversations: rows.map(withoutOwner) });
  }
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const matching = db.select({ id: aiMessages.conversationId }).from(aiMessages).where(sql`${aiMessages.content} LIKE ${pattern} ESCAPE '\\'`);
  const rows = await db.select().from(aiConversations)
    .where(and(eq(aiConversations.ownerId, owner), or(sql`${aiConversations.title} LIKE ${pattern} ESCAPE '\\'`, inArray(aiConversations.id, matching))))
    .orderBy(desc(aiConversations.updatedAt)).limit(100);
  const found = rows.length
    ? await db.select({ conversationId: aiMessages.conversationId, content: aiMessages.content }).from(aiMessages)
      .where(and(inArray(aiMessages.conversationId, rows.map(row => row.id)), sql`${aiMessages.content} LIKE ${pattern} ESCAPE '\\'`))
      .orderBy(desc(aiMessages.createdAt)).limit(1000)
    : [];
  const snippets = new Map<string, string>();
  for (const message of found) if (!snippets.has(message.conversationId)) snippets.set(message.conversationId, searchSnippet(message.content, query));
  return Response.json({ conversations: rows.map(row => ({ ...withoutOwner(row), match: snippets.get(row.id) ?? null })) });
});

export const POST = route(async (request, _params, owner) => {
  const body = await readJson<{ provider: string; model: string }>(request);
  if (!isProviderId(body.provider)) throw new HttpError(400, "Choose a provider.");
  const model = typeof body.model === "string" && body.model.trim() ? body.model.trim().slice(0, 120) : providerById(body.provider)!.defaultModel;
  const now = Date.now();
  const conversation = { id: crypto.randomUUID(), ownerId: owner, title: NEW_TITLE, provider: body.provider, model, createdAt: now, updatedAt: now };
  await getDb().insert(aiConversations).values(conversation);
  return Response.json({ conversation: withoutOwner(conversation) }, { status: 201 });
});
