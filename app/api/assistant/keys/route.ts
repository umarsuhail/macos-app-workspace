import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { aiKeys } from "@/db/schema";
import { isProviderId } from "@/apps/assistant/providers";
import { keyStatus } from "../providers";
import { HttpError, readJson, route } from "../shared";

// Reports which providers have a key, never the keys themselves.
export const GET = route(async (_request, _params, owner) => Response.json({ keys: await keyStatus(owner) }));

export const PUT = route(async (request, _params, owner) => {
  const body = await readJson<{ provider: string; apiKey: string | null }>(request);
  if (!isProviderId(body.provider)) throw new HttpError(400, "Unknown provider.");
  const db = getDb();
  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  if (!apiKey) {
    await db.delete(aiKeys).where(and(eq(aiKeys.ownerId, owner), eq(aiKeys.provider, body.provider)));
  } else {
    if (apiKey.length > 512 || /\s/.test(apiKey)) throw new HttpError(400, "That doesn't look like an API key.");
    await db.insert(aiKeys).values({ ownerId: owner, provider: body.provider, apiKey, updatedAt: Date.now() })
      .onConflictDoUpdate({ target: [aiKeys.ownerId, aiKeys.provider], set: { apiKey, updatedAt: Date.now() } });
  }
  return Response.json({ keys: await keyStatus(owner) });
});
