// Runs the Media Library's API routes against a fresh database in a temporary folder,
// plus the pure helpers for image sizes, tags and ZIP archives.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { imageSize } from "@/app/api/media/image-info";
import { crc32, zipStream } from "@/app/api/media/zip";

const dataDir = mkdtempSync(path.join(tmpdir(), "media-test-"));
process.env.DATA_DIR = dataDir;

const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const png = (width: number, height: number, seed = 0) =>
  Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, ...u32(width), ...u32(height), 8, 6, 0, 0, 0, seed]);

test("imageSize reads PNG, GIF, JPEG (with EXIF rotation), WebP and AVIF headers", () => {
  assert.deepEqual(imageSize(png(640, 480)), { width: 640, height: 480 });
  assert.deepEqual(imageSize(Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x2c, 0x01, 0xc8, 0x00])), { width: 300, height: 200 });

  const sof = [0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0xe0, 0x02, 0x80, 0x03];
  assert.deepEqual(imageSize(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, ...sof])), { width: 640, height: 480 });
  // APP1 Exif, big-endian TIFF with one IFD entry: orientation 6 (rotated 90°).
  const tiff = [0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, 0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00];
  const exif = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff];
  const app1 = [0xff, 0xe1, 0x00, exif.length + 2, ...exif];
  assert.deepEqual(imageSize(Uint8Array.from([0xff, 0xd8, ...app1, ...sof])), { width: 480, height: 640 });

  const riff = (chunk: string, body: number[]) => Uint8Array.from([..."RIFF"].map(c => c.charCodeAt(0)).concat([0, 0, 0, 0], [..."WEBP"].map(c => c.charCodeAt(0)), [...chunk].map(c => c.charCodeAt(0)), [0, 0, 0, 0], body));
  assert.deepEqual(imageSize(riff("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, 0x20, 0x03, 0x58, 0x02])), { width: 800, height: 600 });
  assert.deepEqual(imageSize(riff("VP8X", [0, 0, 0, 0, 0x1f, 0x03, 0x00, 0x57, 0x02, 0x00])), { width: 800, height: 600 });
  // VP8L: width-1 = 99, height-1 = 49 packed into 14-bit fields.
  const w = 99, h = 49, bits = w | (h << 14);
  assert.deepEqual(imageSize(riff("VP8L", [0x2f, bits & 255, (bits >> 8) & 255, (bits >> 16) & 255, (bits >> 24) & 255])), { width: 100, height: 50 });

  const ispe = [..."ispe"].map(c => c.charCodeAt(0));
  assert.deepEqual(imageSize(Uint8Array.from([0, 0, 0, 0, ...[..."ftypavif"].map(c => c.charCodeAt(0)), 0, 0, 0, 20, ...ispe, 0, 0, 0, 0, ...u32(1920), ...u32(1080)])), { width: 1920, height: 1080 });
  assert.equal(imageSize(Uint8Array.from([1, 2, 3])), null);
});

test("cleanTags trims, drops duplicates ignoring case, and limits count and length", async () => {
  // Imported here: the module reads DATA_DIR when it loads.
  const { cleanTags } = await import("@/app/api/media/shared");
  assert.deepEqual(cleanTags([" Beach ", "beach", "2024", "", 5, "a".repeat(60)]), ["Beach", "2024", "a".repeat(40)]);
  assert.equal(cleanTags(Array.from({ length: 40 }, (_, i) => `t${i}`)).length, 20);
  assert.deepEqual(cleanTags("nope"), []);
});

test("zipStream writes a ZIP that unzip reads back, with unique names", async () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const files = [
    { name: "a.txt", date: new Date(2024, 0, 2, 3, 4, 6), read: async () => new TextEncoder().encode("hello") },
    { name: "a.txt", date: new Date(2024, 0, 2), read: async () => new TextEncoder().encode("second") },
    { name: "café.png", date: new Date(2024, 0, 2), read: async () => png(2, 2) },
  ];
  const bytes = new Uint8Array(await new Response(zipStream(files)).arrayBuffer());
  const file = path.join(dataDir, "test.zip");
  writeFileSync(file, bytes);
  const listing = execFileSync("python3", ["-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print('\\n'.join(f'{i.filename}={z.read(i).hex()}' for i in z.infolist()))", file]).toString().trim().split("\n");
  assert.deepEqual(listing, [`a.txt=${Buffer.from("hello").toString("hex")}`, `a (2).txt=${Buffer.from("second").toString("hex")}`, `café.png=${Buffer.from(png(2, 2)).toString("hex")}`]);
});

type Handler = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response>;
let routes: {
  projects: { POST: Handler };
  images: { GET: Handler; POST: Handler };
  image: { PATCH: Handler };
  archive: { GET: Handler };
};

before(async () => {
  const { migrateDb } = await import("@/db");
  await migrateDb();
  routes = {
    projects: (await import("@/app/api/media/projects/route")) as never,
    images: (await import("@/app/api/media/projects/[id]/images/route")) as never,
    image: (await import("@/app/api/media/images/[id]/route")) as never,
    archive: (await import("@/app/api/media/projects/[id]/archive/route")) as never,
  };
});
after(() => rmSync(dataDir, { recursive: true, force: true }));

const call = (handler: Handler, url: string, params: Record<string, string> = {}, init: RequestInit = {}) =>
  handler(new Request(`http://localhost${url}`, { ...init, headers: { "x-media-client": "1", ...init.headers } }), { params: Promise.resolve(params) });
const json = (body: unknown): RequestInit => ({ method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

async function upload(projectId: string, name: string, bytes: Uint8Array) {
  const response = await call(routes.images.POST, `/api/media/projects/${projectId}/images`, { id: projectId }, { method: "POST", headers: { "x-file-name": name }, body: bytes as BodyInit });
  return { status: response.status, body: await response.json() };
}
const list = async (projectId: string, query = "") =>
  (await call(routes.images.GET, `/api/media/projects/${projectId}/images?offset=0${query}`, { id: projectId })).json();

let projectId = "";
const ids: Record<string, string> = {};

test("uploads record pixel size, and the same image twice in one project is skipped", async () => {
  const created = await (await call(routes.projects.POST, "/api/media/projects", {}, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Trip" }) })).json();
  projectId = created.project.id;
  const first = await upload(projectId, "wide.png", png(800, 200, 1));
  assert.equal(first.status, 201);
  assert.equal(first.body.image.width, 800);
  assert.equal(first.body.image.height, 200);
  assert.equal(first.body.image.favorite, false);
  assert.deepEqual(first.body.image.tags, []);
  ids.wide = first.body.image.id;

  const again = await upload(projectId, "copy of wide.png", png(800, 200, 1));
  assert.equal(again.status, 200);
  assert.equal(again.body.duplicate, true);
  assert.equal(again.body.image.id, ids.wide);

  ids.tall = (await upload(projectId, "tall.png", png(100, 900, 2))).body.image.id;
  ids.small = (await upload(projectId, "b-small.png", png(10, 10, 3))).body.image.id;
  assert.equal((await list(projectId)).images.length, 3);
});

test("favorites and tags save, filter the list, and count per project", async () => {
  const fav = await (await call(routes.image.PATCH, `/api/media/images/${ids.tall}`, { id: ids.tall }, json({ favorite: true }))).json();
  assert.deepEqual(fav, { favorite: true });
  const tagged = await (await call(routes.image.PATCH, `/api/media/images/${ids.tall}`, { id: ids.tall }, json({ tags: ["Beach", "beach", "sunset"] }))).json();
  assert.deepEqual(tagged, { tags: ["Beach", "sunset"] });
  await call(routes.image.PATCH, `/api/media/images/${ids.small}`, { id: ids.small }, json({ tags: ["sunset"] }));

  const all = await list(projectId);
  assert.equal(all.favorites, 1);
  assert.deepEqual(all.tags, [{ name: "sunset", count: 2 }, { name: "Beach", count: 1 }]);
  assert.deepEqual((await list(projectId, "&favorites=1")).images.map((i: { id: string }) => i.id), [ids.tall]);
  assert.deepEqual((await list(projectId, "&tag=sunset&sort=name")).images.map((i: { id: string }) => i.id), [ids.small, ids.tall]);
  assert.deepEqual((await list(projectId, "&q=beach")).images.map((i: { id: string }) => i.id), [ids.tall]);
  const bad = await call(routes.image.PATCH, `/api/media/images/${ids.tall}`, { id: ids.tall }, json({ favorite: "yes" }));
  assert.equal(bad.status, 400);
});

test("the list sorts by name, size and age", async () => {
  const order = async (sort: string) => (await list(projectId, `&sort=${sort}`)).images.map((i: { id: string }) => i.id);
  assert.deepEqual(await order("name"), [ids.small, ids.tall, ids.wide]);
  assert.deepEqual(await order("oldest"), [ids.wide, ids.tall, ids.small]);
  assert.deepEqual(await order("newest"), [ids.small, ids.tall, ids.wide]);
  const bySize = await order("largest");
  assert.equal(bySize.length, 3);
});

test("selected images download as one ZIP, and unknown ids are refused", async () => {
  const response = await call(routes.archive.GET, `/api/media/projects/${projectId}/archive?ids=${ids.wide},${ids.small}`, { id: projectId });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-disposition") ?? "", /Trip\.zip/);
  const file = path.join(dataDir, "sel.zip");
  writeFileSync(file, new Uint8Array(await response.arrayBuffer()));
  const names = execFileSync("python3", ["-c", "import sys,zipfile;print(','.join(zipfile.ZipFile(sys.argv[1]).namelist()))", file]).toString().trim();
  assert.equal(names, "wide.png,b-small.png");
  const whole = await call(routes.archive.GET, `/api/media/projects/${projectId}/archive`, { id: projectId });
  assert.equal(whole.status, 200);
  const missing = await call(routes.archive.GET, `/api/media/projects/${projectId}/archive?ids=nope`, { id: projectId });
  assert.equal(missing.status, 404);
});
