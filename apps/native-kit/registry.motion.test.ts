import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildKitMotion, registryPath } from "../../scripts/build-kit-motion.mjs";

test("animation registry items match the kit source and Dotmotion (npm run build:kit-motion)", async () => {
  const files = await buildKitMotion();
  for (const [file, content] of Object.entries(files)) {
    const onDisk = readFileSync(registryPath(file), "utf8").replace(/\r\n/g, "\n");
    assert.equal(onDisk, content.replace(/\r\n/g, "\n"), `${file} is out of date`);
  }
});

test("the bundled runtime exports what <DotMotion> imports", async () => {
  const item = JSON.parse((await buildKitMotion())["dot-motion.json"]);
  const runtime = item.files.find((f: { path: string }) => f.path === "dot-motion-runtime.ts").content as string;
  const kit = item.files.find((f: { path: string }) => f.path === "dot-motion.tsx").content as string;
  const imported = kit.match(/import \{([^}]+)\} from "\.\/dot-motion-runtime"/)![1].split(",").map((s) => s.trim());
  for (const name of imported) assert.match(runtime, new RegExp(`export const \\{[^}]*\\b${name}\\b`), `${name} is not exported`);
});
