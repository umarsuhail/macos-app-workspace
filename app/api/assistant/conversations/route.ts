import { and, desc, eq, like } from "drizzle-orm";
import { getDb } from "@/db";
import { aiConversations } from "@/db/schema";
import { isProviderId, providerById } from "@/apps/assistant/providers";
import { HttpError, NEW_TITLE, readJson, route, withoutOwner } from "../shared";



export const GET = route(async (request, _params, owner) => {
  const query = new URL(request.url).searchParams.get("q")?.trim();
  const rows = await getDb()
    .select()
    .from(aiConversations)
    .where(query ? and(eq(aiConversations.ownerId, owner), like(aiConversations.title, `%${query.replace(/[%_]/g, "")}%`)) : eq(aiConversations.ownerId, owner))
    .orderBy(desc(aiConversations.updatedAt))
    .limit(500);
  return Response.json({ conversations: rows.map(withoutOwner) });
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
