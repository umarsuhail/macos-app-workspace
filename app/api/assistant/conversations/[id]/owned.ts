import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { aiConversations } from "@/db/schema";
import { HttpError } from "../../shared";

export async function ownedConversation(id: string, owner: string) {
  const [conversation] = await getDb().select().from(aiConversations).where(and(eq(aiConversations.id, id), eq(aiConversations.ownerId, owner)));
  if (!conversation) throw new HttpError(404, "This conversation doesn't exist any more.");
  return conversation;
}
