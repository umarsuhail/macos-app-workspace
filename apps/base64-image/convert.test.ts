import assert from "node:assert/strict";
import { test } from "node:test";
import { combineOutputs, decodeInput, fitWithin, findDataUrls, formatOutput, identifierFor, svgDataUrl, type OutputSource } from "./convert";

const PNG64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]).toString("base64");
const logo: OutputSource = { name: "site-logo.png", mime: "image/png", base64: PNG64, width: 32, height: 16 };
const url = `data:image/png;base64,${PNG64}`;

test("the original formats still work", () => {
  assert.equal(formatOutput("dataurl", logo), url);
  assert.equal(formatOutput("base64", logo), PNG64);
  assert.equal(formatOutput("markdown", logo), `![site-logo](${url})`);
  assert.equal(formatOutput("css", logo), `background-image: url("${url}");`);
});

test("HTML, React and CSS classes carry the image's size and name", () => {
  assert.equal(formatOutput("html", logo), `<img src="${url}" alt="site-logo" width="32" height="16">`);
  assert.equal(formatOutput("react", logo), `<img src="${url}" alt="site-logo" width={32} height={16} />`);
  assert.equal(formatOutput("cssclass", logo), `.site-logo {\n  background-image: url("${url}");\n  width: 32px;\n  height: 16px;\n}`);
  assert.equal(formatOutput("html", { ...logo, width: undefined, height: undefined }), `<img src="${url}" alt="site-logo">`);
});

test("JSON, JavaScript and favicon outputs", () => {
  assert.deepEqual(JSON.parse(formatOutput("json", logo)), { name: "site-logo.png", type: "image/png", width: 32, height: 16, dataUrl: url });
  assert.equal(formatOutput("js", logo), `export const siteLogo = "${url}";`);
  assert.equal(formatOutput("favicon", logo), `<link rel="icon" type="image/png" href="${url}">`);
});

test("Base64URL drops padding and swaps + and /, and wrapped lines are 76 characters", () => {
  const source = { ...logo, base64: "ab+/cd==" };
  assert.equal(formatOutput("base64url", source), "ab-_cd");
  const long = { ...logo, base64: "A".repeat(160) };
  assert.deepEqual(formatOutput("wrapped", long).split("\n").map(line => line.length), [76, 76, 8]);
});

test("identifierFor makes a safe name from any file name", () => {
  assert.equal(identifierFor("site-logo.png"), "siteLogo");
  assert.equal(identifierFor("2x icon (dark).svg"), "image2xIconDark");
  assert.equal(identifierFor(".png"), "image");
});

test("an SVG can use a URL-encoded data URL, which is smaller than Base64", () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">\n  <circle cx="5" cy="5" r="4" fill="#f00"/>\n</svg>\n';
  const compact = svgDataUrl(svg);
  assert.equal(compact, "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Ccircle cx='5' cy='5' r='4' fill='%23f00'/%3E%3C/svg%3E");
  assert.ok(compact.length < `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`.length);
  assert.equal(decodeURIComponent(compact.slice("data:image/svg+xml,".length)).includes("fill='#f00'"), true);
  // Single quotes in the SVG keep its double quotes, encoded.
  assert.match(svgDataUrl(`<svg a="it's"></svg>`), /a=%22it's%22/);
  assert.equal(formatOutput("css", { ...logo, mime: "image/svg+xml", compactUrl: compact }), `background-image: url("${compact}");`);
});

test("combineOutputs joins several images in the shape of the format", () => {
  const icon = { ...logo, name: "icon.png", width: 8, height: 8 };
  assert.equal(combineOutputs("js", [logo, icon]), `export const siteLogo = "${url}";\nexport const icon = "${url}";`);
  assert.deepEqual(JSON.parse(combineOutputs("json", [logo, icon])).map((item: { name: string }) => item.name), ["site-logo.png", "icon.png"]);
  assert.equal(combineOutputs("cssclass", [logo, icon]).split("\n\n").length, 2);
  assert.equal(combineOutputs("js", [logo, { ...logo }]).split("\n")[1], `export const siteLogo2 = "${url}";`);
});

test("findDataUrls pulls every image out of pasted CSS or HTML, once each", () => {
  const gif64 = Buffer.from("GIF89a\x01\x00\x01\x00").toString("base64");
  const text = `.a { background: url("${url}"); }\n.b { background: url(data:image/gif;base64,${gif64}); }\n<img src="${url}">\n<img src="data:text/plain;base64,aGVsbG8=">`;
  const found = findDataUrls(text);
  assert.deepEqual(found.images.map(item => item.type.label), ["PNG", "GIF"]);
  assert.equal(found.skipped, 1);
  assert.deepEqual(findDataUrls(PNG64), { images: [], skipped: 0 });
});

test("decoding still takes raw Base64", () => {
  const result = decodeInput(PNG64);
  assert.ok(result?.ok);
  assert.equal(result.type.label, "PNG");
});

test("fitWithin scales down to the longest side and never up", () => {
  assert.deepEqual(fitWithin(4000, 2000, 1000), { width: 1000, height: 500 });
  assert.deepEqual(fitWithin(300, 200, 1000), { width: 300, height: 200 });
  assert.deepEqual(fitWithin(333, 1000, 100), { width: 33, height: 100 });
});
