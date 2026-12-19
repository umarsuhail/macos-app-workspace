// Runs the Assistant's API routes against a fresh database in a temporary folder, with
// the providers replaced by a stub that records what it was sent.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

const dataDir = mkdtempSync(path.join(tmpdir(), "assistant-test-"));
process.env.DATA_DIR = dataDir;
process.env.ANTHROPIC_API_KEY = "test-anthropic";
process.env.OPENAI_API_KEY = "test-openai";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const sent: { url: string; body: Record<string, unknown> }[] = [];
const realFetch = globalThis.fetch;

type Handler = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response>;
let routes: { conversations: { GET: Handler; POST: Handler }; conversation: { GET: Handler; DELETE: Handler }; chat: { POST: Handler }; attachment: { GET: Handler } };

before(async () => {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    sent.push({ url, body: JSON.parse(String(init?.body ?? "{}")) });
    const lines = url.includes("anthropic")
      ? [{ type: "content_block_delta", delta: { type: "text_delta", text: "Hello " } }, { type: "content_block_delta", delta: { type: "text_delta", text: "there" } }]
      : [{ choices: [{ delta: { content: "From GPT" } }] }];
    return new Response(`${lines.map(line => `data: ${JSON.stringify(line)}\n\n`).join("")}data: [DONE]\n\n`, { headers: { "content-type": "text/event-stream" } });
  }) as typeof fetch;
  const { migrateDb } = await import("@/db");
  await migrateDb();
  routes = {
    conversations: await import("@/app/api/assistant/conversations/route") as never,
    conversation: await import("@/app/api/assistant/conversations/[id]/route") as never,
    chat: await import("@/app/api/assistant/conversations/[id]/chat/route") as never,
    attachment: await import("@/app/api/assistant/attachments/[id]/route") as never,
  };
});

after(() => {
  globalThis.fetch = realFetch;
  rmSync(dataDir, { recursive: true, force: true });
});

const call = (handler: Handler, url: string, params: Record<string, string> = {}, init: RequestInit = {}) =>
  handler(new Request(`http://localhost${url}`, { ...init, headers: { "x-assistant-client": "1", "content-type": "application/json", ...init.headers } }), { params: Promise.resolve(params) });

async function chat(id: string, body: object) {
  const response = await call(routes.chat.POST, `/api/assistant/conversations/${id}/chat`, { id }, { method: "POST", body: JSON.stringify(body) });
  const text = await response.text();
  assert.equal(response.status, 200, text);
  return text.trim().split("\n").map(line => JSON.parse(line));
}

let conversationId = "";
let firstMessageId = "";

test("a message with an image and a text file reaches Claude as image and file blocks, with custom instructions", async () => {
  const created = await (await call(routes.conversations.POST, "/api/assistant/conversations", {}, { method: "POST", body: JSON.stringify({ provider: "anthropic", model: "claude-opus-5-5" }) })).json();
  conversationId = created.conversation.id;
  const events = await chat(conversationId, {
    provider: "anthropic", model: "claude-opus-5-5", content: "What are these?", instructions: "Answer in one line.",
    attachments: [{ kind: "image", name: "dot.png", data: Buffer.from(PNG).toString("base64") }, { kind: "text", name: "notes.txt", data: "remember the milk" }],
  });
  firstMessageId = events[0].user.id;
  assert.deepEqual(events[0].user.attachments.map((item: { name: string }) => item.name), ["dot.png", "notes.txt"]);
  assert.equal(events.at(-1).message.content, "Hello there");

  const request = sent.at(-1)!;
  assert.match(request.url, /api\.anthropic\.com/);
  assert.match(String(request.body.system), /Answer in one line\./);
  const [message] = request.body.messages as { content: { type: string; text?: string; source?: { data: string } }[] }[];
  assert.deepEqual(message.content.map(block => block.type), ["image", "text", "text"]);
  assert.equal(message.content[0].source!.data, Buffer.from(PNG).toString("base64"));
  assert.equal(message.content[1].text, '<file name="notes.txt">\nremember the milk\n</file>');
});

test("the chat lists its attachments, and the image is served from storage", async () => {
  const data = await (await call(routes.conversation.GET, `/api/assistant/conversations/${conversationId}`, { id: conversationId })).json();
  const image = data.messages[0].attachments.find((item: { kind: string }) => item.kind === "image");
  assert.deepEqual(image, { id: image.id, name: "dot.png", kind: "image", contentType: "image/png", size: PNG.length });
  const file = await call(routes.attachment.GET, `/api/assistant/attachments/${image.id}`, { id: image.id });
  assert.equal(file.headers.get("content-type"), "image/png");
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), PNG);
});

test("switching to ChatGPT sends the earlier image as a data URL", async () => {
  await chat(conversationId, { provider: "openai", model: "gpt-5", content: "And now?" });
  const request = sent.at(-1)!;
  assert.match(request.url, /api\.openai\.com/);
  const messages = request.body.messages as { role: string; content: unknown }[];
  const parts = messages[1].content as { type: string; image_url?: { url: string } }[];
  assert.equal(parts.at(-1)!.image_url!.url, `data:image/png;base64,${Buffer.from(PNG).toString("base64")}`);
  assert.deepEqual(messages.map(item => item.role), ["system", "user", "assistant", "user"]);
});

test("editing the first message keeps its attachments and drops everything after it", async () => {
  const events = await chat(conversationId, { provider: "anthropic", model: "claude-opus-5-5", content: "What is the dot's colour?", edit: firstMessageId });
  assert.equal(events[0].user.id, firstMessageId);
  const data = await (await call(routes.conversation.GET, `/api/assistant/conversations/${conversationId}`, { id: conversationId })).json();
  assert.deepEqual(data.messages.map((item: { role: string; content: string }) => `${item.role}: ${item.content}`), ["user: What is the dot's colour?", "assistant: Hello there"]);
  assert.equal(data.messages[0].attachments.length, 2);
  assert.equal((sent.at(-1)!.body.messages as unknown[]).length, 1);
});

test("search finds words inside messages and says where", async () => {
  const data = await (await call(routes.conversations.GET, "/api/assistant/conversations?q=colour")).json();
  assert.equal(data.conversations.length, 1);
  assert.equal(data.conversations[0].match, "What is the dot's colour?");
  const none = await (await call(routes.conversations.GET, "/api/assistant/conversations?q=zebra")).json();
  assert.equal(none.conversations.length, 0);
});

test("a file that isn't an image is turned down with a reason", async () => {
  const response = await call(routes.chat.POST, `/api/assistant/conversations/${conversationId}/chat`, { id: conversationId }, { method: "POST", body: JSON.stringify({ provider: "anthropic", model: "x", content: "hi", attachments: [{ kind: "image", name: "evil.svg", data: Buffer.from("<svg/>").toString("base64") }] }) });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /evil\.svg/);
});

test("deleting the chat removes its image files", async () => {
  const files = () => (existsSync(path.join(dataDir, "files", "assistant")) ? readdirSync(path.join(dataDir, "files", "assistant")) : []);
  assert.equal(files().length, 1);
  const response = await call(routes.conversation.DELETE, `/api/assistant/conversations/${conversationId}`, { id: conversationId }, { method: "DELETE" });
  assert.equal(response.status, 200);
  assert.equal(files().length, 0);
});
