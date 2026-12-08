import { apiRoute } from "@/lib/server/api";

export { HttpError, readJson } from "@/lib/server/api";

export const route = apiRoute("x-assistant-client", "the Assistant");

export const NEW_TITLE = "New chat";

export function withoutOwner<T extends { ownerId: string }>(row: T): Omit<T, "ownerId"> {
  const copy: Partial<T> = { ...row };
  delete copy.ownerId;
  return copy as Omit<T, "ownerId">;
}
