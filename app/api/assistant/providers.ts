import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { aiKeys } from "@/db/schema";
import { providerById, type ProviderId } from "@/apps/assistant/providers";
import { HttpError } from "./shared";

export type ChatTurn = { role: "user" | "assistant"; content: string };

const SYSTEM_PROMPT = [
  "You are a helpful assistant inside a desktop workspace app.",
  "The user can switch between AI providers in the middle of a conversation, so earlier assistant replies may have been written by a different model.",
  "Treat the whole history as your own conversation with the user and continue it naturally. Format answers in Markdown.",
].join(" ");

const ANTHROPIC_VERSION = "2023-06-01";
const MAX_OUTPUT_TOKENS = 8192;
const TIMEOUT_MS = 10 * 60_000;

const PROVIDER_IDS: ProviderId[] = ["openai", "anthropic", "xai"];
const envKey = (provider: ProviderId) => ({ openai: process.env.OPENAI_API_KEY, anthropic: process.env.ANTHROPIC_API_KEY, xai: process.env.XAI_API_KEY })[provider];

// A key the user saved in the app wins over one set in the server's environment.
export async function keyStatus(owner: string) {
  const saved = await getDb().select({ provider: aiKeys.provider, apiKey: aiKeys.apiKey }).from(aiKeys).where(eq(aiKeys.ownerId, owner));
  const byProvider = new Map(saved.map(row => [row.provider, row.apiKey]));
  return PROVIDER_IDS.map(provider => {
    const key = byProvider.get(provider);
    return {
      provider,
      source: key ? "saved" as const : envKey(provider) ? "server" as const : null,
      hint: key ? `…${key.slice(-4)}` : null,
    };
  });
}

export async function getApiKey(owner: string, provider: ProviderId) {
  const [row] = await getDb().select({ apiKey: aiKeys.apiKey }).from(aiKeys).where(and(eq(aiKeys.ownerId, owner), eq(aiKeys.provider, provider)));
  const key = row?.apiKey ?? envKey(provider);
  if (!key) throw new HttpError(400, `Add a ${providerById(provider)!.name} API key in the Assistant's settings first.`);
  return key;
}

const BASE_URL: Record<Exclude<ProviderId, "anthropic">, string> = {
  openai: "https://api.openai.com/v1",
  xai: "https://api.x.ai/v1",
};

function authHeaders(provider: ProviderId, key: string): Record<string, string> {
  return provider === "anthropic"
    ? { "x-api-key": key, "anthropic-version": ANTHROPIC_VERSION }
    : { authorization: `Bearer ${key}` };
}

// Providers answer errors with JSON in a few shapes; pull out the readable part.
async function upstreamError(provider: ProviderId, response: Response) {
  const text = await response.text().catch(() => "");
  let detail = text.slice(0, 400);
  try {
    const data = JSON.parse(text) as { error?: { message?: string } | string; message?: string };
    detail = (typeof data.error === "string" ? data.error : data.error?.message) ?? data.message ?? detail;
  } catch { /* not JSON */ }
  const name = providerById(provider)!.name;
  if (response.status === 401 || response.status === 403) return `${name} rejected the API key (${response.status}). ${detail}`.trim();
  if (response.status === 429) return `${name} is rate limiting requests or the account is out of credit. ${detail}`.trim();
  return `${name} returned ${response.status}. ${detail}`.trim();
}

// Chat models only: the model lists also hold embedding, audio and image models.
const CHAT_MODEL: Record<ProviderId, (id: string) => boolean> = {
  openai: id => /^(gpt-|chatgpt-|o\d)/.test(id) && !/(audio|realtime|tts|transcribe|image|search|embedding|instruct)/.test(id),
  anthropic: id => id.startsWith("claude"),
  xai: id => id.startsWith("grok") && !/(image|imagine|vision)/.test(id),
};

export async function listModels(provider: ProviderId, key: string) {
  const url = provider === "anthropic" ? "https://api.anthropic.com/v1/models?limit=1000" : `${BASE_URL[provider]}/models`;
  const response = await fetch(url, { headers: authHeaders(provider, key), signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new HttpError(502, await upstreamError(provider, response));
  const data = (await response.json()) as { data?: { id: string; created?: number; created_at?: string }[] };
  const models = (data.data ?? []).filter(model => CHAT_MODEL[provider](model.id));
  const time = (model: (typeof models)[number]) => model.created ? model.created * 1000 : model.created_at ? Date.parse(model.created_at) : 0;
  return models.sort((a, b) => time(b) - time(a)).map(model => model.id);
}

// Anthropic needs strictly alternating turns that start with the user; merge any runs.
function alternating(turns: ChatTurn[]) {
  const merged: ChatTurn[] = [];
  for (const turn of turns) {
    const last = merged.at(-1);
    if (last?.role === turn.role) last.content += `\n\n${turn.content}`;
    else merged.push({ ...turn });
  }
  while (merged[0]?.role === "assistant") merged.shift();
  return merged;
}

async function* sseData(body: ReadableStream<Uint8Array>) {
  const reader = body.pipeThrough(new TextDecoderStream() as unknown as ReadableWritablePair<string, Uint8Array>).getReader();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += value;
      let end: number;
      while ((end = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, end).replace(/\r$/, "");
        buffer = buffer.slice(end + 1);
        if (line.startsWith("data:")) yield line.slice(5).trim();
      }
    }
  } finally {
    reader.releaseLock();
  }
}

// Streams the reply's text, piece by piece.
export async function* streamReply(provider: ProviderId, model: string, key: string, history: ChatTurn[], signal: AbortSignal) {
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]);
  let response: Response;
  if (provider === "anthropic") {
    response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { ...authHeaders(provider, key), "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: MAX_OUTPUT_TOKENS, system: SYSTEM_PROMPT, messages: alternating(history), stream: true }),
      signal: timeout,
    });
  } else {
    response = await fetch(`${BASE_URL[provider]}/chat/completions`, {
      method: "POST",
      headers: { ...authHeaders(provider, key), "content-type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "system", content: SYSTEM_PROMPT }, ...history], stream: true }),
      signal: timeout,
    });
  }
  if (!response.ok || !response.body) throw new HttpError(502, await upstreamError(provider, response));

  for await (const data of sseData(response.body)) {
    if (!data || data === "[DONE]") continue;
    let event: Record<string, unknown>;
    try { event = JSON.parse(data); } catch { continue; }
    if (provider === "anthropic") {
      if (event.type === "content_block_delta") {
        const delta = event.delta as { type?: string; text?: string };
        if (delta.type === "text_delta" && delta.text) yield delta.text;
      } else if (event.type === "error") {
        throw new HttpError(502, `Claude stopped with an error: ${(event.error as { message?: string })?.message ?? "unknown error"}`);
      }
    } else {
      if (event.error) throw new HttpError(502, `${providerById(provider)!.name} stopped with an error: ${(event.error as { message?: string }).message ?? "unknown error"}`);
      const choices = event.choices as { delta?: { content?: string | null } }[] | undefined;
      const text = choices?.[0]?.delta?.content;
      if (text) yield text;
    }
  }
}
