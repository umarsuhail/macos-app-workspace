import type { AttachmentInfo, AttachmentKind } from "./payload";
import type { ProviderId } from "./providers";

export type Conversation = { id: string; title: string; provider: ProviderId; model: string; createdAt: number; updatedAt: number; match?: string | null };
export type Message = { id: string; conversationId: string; role: "user" | "assistant"; content: string; provider: ProviderId | null; model: string | null; status: "done" | "stopped" | "error"; createdAt: number; attachments?: AttachmentInfo[] };
// A file picked for the next message: images as base64, text files as text.
export type NewAttachment = { kind: AttachmentKind; name: string; data: string };
export type KeyStatus = { provider: ProviderId; source: "saved" | "server" | null; hint: string | null };

export type ChatEvent =
  | { type: "start"; conversation: Pick<Conversation, "title" | "provider" | "model">; user?: Message }
  | { type: "delta"; text: string }
  | { type: "warning"; message: string }
  | { type: "done"; message: Message };

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const HEADERS = { "x-assistant-client": "1" };

async function send(path: string, init: RequestInit = {}) {
  let response: Response;
  try {
    response = await fetch(`/api/assistant${path}`, { ...init, headers: { ...HEADERS, ...init.headers } });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "Couldn't reach the server. Check your connection and try again.");
  }
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(response.status, data?.error ?? "Something went wrong. Try again.");
  }
  return response;
}

const call = async <T>(path: string, init?: RequestInit) => (await send(path, init)).json() as Promise<T>;
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export const listConversations = (query?: string) => call<{ conversations: Conversation[] }>(`/conversations${query ? `?q=${encodeURIComponent(query)}` : ""}`).then(result => result.conversations);
export const attachmentUrl = (id: string, download = false) => `/api/assistant/attachments/${id}${download ? "?download" : ""}`;
export const createConversation = (provider: ProviderId, model: string) => call<{ conversation: Conversation }>("/conversations", json("POST", { provider, model })).then(result => result.conversation);
export const getConversation = (id: string) => call<{ conversation: Conversation; messages: Message[] }>(`/conversations/${id}`);
export const updateConversation = (id: string, change: Partial<Pick<Conversation, "title" | "provider" | "model">>) => call(`/conversations/${id}`, json("PATCH", change));
export const deleteConversation = (id: string) => call(`/conversations/${id}`, { method: "DELETE" });

export const listKeys = () => call<{ keys: KeyStatus[] }>("/keys").then(result => result.keys);
export const saveKey = (provider: ProviderId, apiKey: string | null) => call<{ keys: KeyStatus[] }>("/keys", json("PUT", { provider, apiKey })).then(result => result.keys);
export const listModels = (provider: ProviderId) => call<{ models: string[] }>(`/models?provider=${provider}`).then(result => result.models);

// Streams the reply; each event is passed to onEvent as it arrives.
export async function chat(id: string, request: { provider: ProviderId; model: string; content?: string; retry?: boolean; edit?: string; attachments?: NewAttachment[]; instructions?: string }, onEvent: (event: ChatEvent) => void, signal: AbortSignal) {
  const response = await send(`/conversations/${id}/chat`, { ...json("POST", request), signal });
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    let end: number;
    while ((end = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 1);
      if (line.trim()) onEvent(JSON.parse(line) as ChatEvent);
    }
  }
}
