// Shared by the Assistant app and its API routes: what a message may carry, and how a
// conversation is put to each provider. No server or browser APIs, so it can be tested.

import { providerById } from "./providers";

export const MAX_ATTACHMENTS = 10;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // Claude's limit per image; the others allow more.
export const MAX_TEXT_FILE_CHARS = 300_000;
const MAX_NAME_LENGTH = 120;

export type AttachmentKind = "image" | "text";
export type AttachmentInfo = { id: string; name: string; kind: AttachmentKind; contentType: string; size: number };

// Decided from the file's own bytes, so a renamed file can't pass as an image. These four
// are the formats ChatGPT, Claude and Grok all read.
export function imageType(bytes: Uint8Array): string | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value)) return "image/png";
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export type CheckedAttachment =
  | { kind: "image"; name: string; contentType: string; size: number; bytes: Uint8Array }
  | { kind: "text"; name: string; contentType: string; size: number; text: string };

const cleanName = (value: unknown) => (typeof value === "string" ? value.replace(/[\p{Cc}/\\]/gu, " ").replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH) : "") || "file";

function decodeBase64(value: string) {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(value)) return null;
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

// Checks what the browser sent with a message: images as base64, text files as text.
export function checkAttachments(input: unknown): { attachments: CheckedAttachment[] } | { error: string } {
  if (input === undefined || input === null) return { attachments: [] };
  if (!Array.isArray(input)) return { error: "The attachments couldn't be read." };
  if (input.length > MAX_ATTACHMENTS) return { error: `Attach at most ${MAX_ATTACHMENTS} files to one message.` };
  const attachments: CheckedAttachment[] = [];
  for (const raw of input) {
    const item = (raw && typeof raw === "object" ? raw : {}) as { kind?: unknown; name?: unknown; data?: unknown };
    const name = cleanName(item.name);
    if (typeof item.data !== "string") return { error: `${name} couldn't be read.` };
    if (item.kind === "image") {
      const bytes = decodeBase64(item.data);
      const contentType = bytes && imageType(bytes);
      if (!bytes || !contentType) return { error: `${name} isn't a JPEG, PNG, GIF or WebP image, which are the kinds every provider reads.` };
      if (bytes.length > MAX_IMAGE_BYTES) return { error: `${name} is larger than 5 MB.` };
      attachments.push({ kind: "image", name, contentType, size: bytes.length, bytes });
    } else if (item.kind === "text") {
      if (item.data.length > MAX_TEXT_FILE_CHARS) return { error: `${name} is too long to send. Files can be up to ${MAX_TEXT_FILE_CHARS.toLocaleString("en-US")} characters.` };
      attachments.push({ kind: "text", name, contentType: "text/plain", size: item.data.length, text: item.data });
    } else return { error: `${name} isn't a kind of file the Assistant can send.` };
  }
  return { attachments };
}

/* Putting a conversation to a provider */

export type Turn = { role: "user" | "assistant"; content: string; images?: { contentType: string; data: string }[]; files?: { name: string; text: string }[] };

const escapeAttribute = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fileText = (file: { name: string; text: string }) => `<file name="${escapeAttribute(file.name)}">\n${file.text}\n</file>`;

const SYSTEM_PROMPT = [
  "You are a helpful assistant inside a desktop workspace app.",
  "The user can switch between AI providers in the middle of a conversation, so earlier assistant replies may have been written by a different model.",
  "Treat the whole history as your own conversation with the user and continue it naturally. Format answers in Markdown.",
  "Files the user attaches appear in <file> tags before their message.",
].join(" ");

export function systemPrompt(instructions?: string) {
  const own = instructions?.trim();
  return own ? `${SYSTEM_PROMPT}\n\nThe user's custom instructions, which apply to every reply:\n${own}` : SYSTEM_PROMPT;
}

type AnthropicBlock = { type: "text"; text: string } | { type: "image"; source: { type: "base64"; media_type: string; data: string } };
export type AnthropicMessage = { role: "user" | "assistant"; content: string | AnthropicBlock[] };

// Claude reads images before the question about them, so they go first.
function anthropicContent(turn: Turn): string | AnthropicBlock[] {
  if (!turn.images?.length && !turn.files?.length) return turn.content;
  return [
    ...(turn.images ?? []).map((image): AnthropicBlock => ({ type: "image", source: { type: "base64", media_type: image.contentType, data: image.data } })),
    ...(turn.files ?? []).map((file): AnthropicBlock => ({ type: "text", text: fileText(file) })),
    ...(turn.content ? [{ type: "text" as const, text: turn.content }] : []),
  ];
}

const asBlocks = (content: string | AnthropicBlock[]): AnthropicBlock[] => (typeof content === "string" ? (content ? [{ type: "text", text: content }] : []) : content);

// Claude needs turns that alternate and start with the user, so runs are merged.
export function anthropicMessages(turns: Turn[]): AnthropicMessage[] {
  const merged: AnthropicMessage[] = [];
  for (const turn of turns) {
    const content = anthropicContent(turn);
    const last = merged.at(-1);
    if (last?.role !== turn.role) merged.push({ role: turn.role, content });
    else if (typeof last.content === "string" && typeof content === "string") last.content += `\n\n${content}`;
    else last.content = [...asBlocks(last.content), ...asBlocks(content)];
  }
  while (merged[0]?.role === "assistant") merged.shift();
  return merged;
}

type OpenAiPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export type OpenAiMessage = { role: "system" | "user" | "assistant"; content: string | OpenAiPart[] };

// The chat completions format that ChatGPT and Grok share.
export function openAiMessages(turns: Turn[], system: string): OpenAiMessage[] {
  return [
    { role: "system", content: system },
    ...turns.map((turn): OpenAiMessage => {
      if (turn.role === "assistant" || (!turn.images?.length && !turn.files?.length)) return { role: turn.role, content: turn.content };
      return { role: "user", content: [
        ...(turn.files ?? []).map((file): OpenAiPart => ({ type: "text", text: fileText(file) })),
        ...(turn.content ? [{ type: "text" as const, text: turn.content }] : []),
        ...(turn.images ?? []).map((image): OpenAiPart => ({ type: "image_url", image_url: { url: `data:${image.contentType};base64,${image.data}` } })),
      ] };
    }),
  ];
}

/* Search and export */

// The words around the first place the term appears, for the search results.
export function searchSnippet(text: string, term: string, radius = 50) {
  const flat = text.replace(/\s+/g, " ").trim();
  const at = flat.toLowerCase().indexOf(term.trim().toLowerCase());
  if (!term.trim() || at < 0) return "";
  const start = Math.max(0, at - radius), end = Math.min(flat.length, at + term.trim().length + radius);
  return `${start > 0 ? "…" : ""}${flat.slice(start, end).trim()}${end < flat.length ? "…" : ""}`;
}

export type ExportMessage = { role: "user" | "assistant"; content: string; provider: string | null; model: string | null; status: string; attachments: AttachmentInfo[] };

export function conversationMarkdown(title: string, messages: ExportMessage[]) {
  const parts = [`# ${title}`];
  for (const message of messages) {
    if (message.status === "error") continue;
    parts.push(message.role === "user" ? "## You" : `## ${providerById(message.provider)?.name ?? "Assistant"}${message.model ? ` (${message.model})` : ""}`);
    if (message.content) parts.push(message.content);
    if (message.attachments.length) parts.push(`_Attached: ${message.attachments.map(item => item.name).join(", ")}_`);
  }
  return `${parts.join("\n\n")}\n`;
}
