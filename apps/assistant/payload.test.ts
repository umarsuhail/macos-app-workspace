import assert from "node:assert/strict";
import { test } from "node:test";
import { anthropicMessages, checkAttachments, conversationMarkdown, imageType, openAiMessages, searchSnippet, systemPrompt, type Turn } from "./payload";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const png64 = Buffer.from(PNG).toString("base64");

test("imageType goes by the file's bytes, not its name", () => {
  assert.equal(imageType(PNG), "image/png");
  assert.equal(imageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(imageType(new TextEncoder().encode("GIF89a....")), "image/gif");
  assert.equal(imageType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ")), "image/webp");
  assert.equal(imageType(new TextEncoder().encode("<svg xmlns=")), null);
});

test("checkAttachments accepts images and text files and reports the type it found", () => {
  const result = checkAttachments([{ kind: "image", name: "shot.jpg", data: png64 }, { kind: "text", name: "notes.md", data: "# Notes" }]);
  assert.ok("attachments" in result);
  assert.deepEqual(result.attachments.map(item => [item.kind, item.name, item.contentType]), [["image", "shot.jpg", "image/png"], ["text", "notes.md", "text/plain"]]);
  assert.equal(result.attachments[0].size, PNG.length);
});

test("checkAttachments turns down what a provider couldn't read", () => {
  assert.match((checkAttachments([{ kind: "image", name: "x.svg", data: Buffer.from("<svg/>").toString("base64") }]) as { error: string }).error, /x\.svg/);
  assert.match((checkAttachments(Array.from({ length: 11 }, (_, index) => ({ kind: "text", name: `${index}.txt`, data: "a" }))) as { error: string }).error, /10/);
  assert.match((checkAttachments([{ kind: "text", name: "big.txt", data: "a".repeat(300_001) }]) as { error: string }).error, /big\.txt/);
  assert.match((checkAttachments([{ kind: "image", name: "huge.png", data: Buffer.from(new Uint8Array(6 * 1024 * 1024).fill(1).map((value, index) => (index < 8 ? PNG[index] : value))).toString("base64") }]) as { error: string }).error, /huge\.png/);
  assert.deepEqual(checkAttachments(undefined), { attachments: [] });
});

const turns: Turn[] = [
  { role: "user", content: "What is in these?", images: [{ contentType: "image/png", data: png64 }], files: [{ name: "a.txt", text: "hello" }] },
  { role: "assistant", content: "A picture and a file." },
  { role: "user", content: "Thanks" },
];

test("Claude gets image blocks, then the files, then the text", () => {
  const [first, second, third] = anthropicMessages(turns);
  assert.deepEqual(first, { role: "user", content: [
    { type: "image", source: { type: "base64", media_type: "image/png", data: png64 } },
    { type: "text", text: '<file name="a.txt">\nhello\n</file>' },
    { type: "text", text: "What is in these?" },
  ] });
  assert.deepEqual(second, { role: "assistant", content: "A picture and a file." });
  assert.deepEqual(third, { role: "user", content: "Thanks" });
});

test("Claude's turns still alternate and start with the user when the history doesn't", () => {
  const messages = anthropicMessages([{ role: "assistant", content: "hi" }, { role: "user", content: "a", images: [{ contentType: "image/png", data: png64 }] }, { role: "user", content: "b" }]);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].role, "user");
  assert.deepEqual((messages[0].content as { type: string }[]).map(block => block.type), ["image", "text", "text"]);
});

test("ChatGPT and Grok get image_url parts with data URLs after the system prompt", () => {
  const messages = openAiMessages(turns, "Be brief.");
  assert.deepEqual(messages[0], { role: "system", content: "Be brief." });
  assert.deepEqual(messages[1], { role: "user", content: [
    { type: "text", text: '<file name="a.txt">\nhello\n</file>' },
    { type: "text", text: "What is in these?" },
    { type: "image_url", image_url: { url: `data:image/png;base64,${png64}` } },
  ] });
  assert.deepEqual(messages[3], { role: "user", content: "Thanks" });
});

test("a file name can't break out of its tag", () => {
  const [message] = anthropicMessages([{ role: "user", content: "x", files: [{ name: 'a">b<c', text: "t" }] }]);
  assert.equal((message.content as { text: string }[])[0].text, '<file name="a&quot;&gt;b&lt;c">\nt\n</file>');
});

test("custom instructions are added to the system prompt", () => {
  assert.doesNotMatch(systemPrompt(""), /custom instructions/i);
  assert.match(systemPrompt("  Answer in British English.  "), /custom instructions[\s\S]*Answer in British English\.$/i);
});

test("searchSnippet shows the words around the first match", () => {
  const text = `${"lorem ipsum ".repeat(20)}the Kafka consumer lag grew ${"dolor sit ".repeat(20)}`;
  const snippet = searchSnippet(text, "kafka");
  assert.match(snippet, /^…/);
  assert.match(snippet, /the Kafka consumer lag/);
  assert.ok(snippet.length <= 122);
  assert.equal(searchSnippet("short text", "short"), "short text");
  assert.equal(searchSnippet("nothing here", "zebra"), "");
});

test("conversationMarkdown writes a readable transcript", () => {
  const markdown = conversationMarkdown("Plans", [
    { role: "user", content: "Hi", provider: null, model: null, status: "done", attachments: [{ id: "1", name: "a.png", kind: "image", contentType: "image/png", size: 4 }] },
    { role: "assistant", content: "Hello **there**", provider: "anthropic", model: "claude-opus-5-5", status: "done", attachments: [] },
    { role: "assistant", content: "Bad key", provider: "openai", model: "gpt-5", status: "error", attachments: [] },
  ]);
  assert.equal(markdown, "# Plans\n\n## You\n\nHi\n\n_Attached: a.png_\n\n## Claude (claude-opus-5-5)\n\nHello **there**\n");
});
