import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildLiveRuntime, GENERATED } from "../../../../../scripts/build-sim-runtime.mjs";

test("the generated live runtime matches the source (run `npm run build:sim-runtime` if not)", async () => {
  const fresh = await buildLiveRuntime();
  const file = readFileSync(GENERATED, "utf8");
  assert.ok(file.includes(JSON.stringify(fresh)), "live-runtime.generated.ts is stale — run `npm run build:sim-runtime`");
});

test("the bundle exposes createRuntime and mountCanvas and runs without a DOM", async () => {
  const code = await buildLiveRuntime();
  const api = new Function(`${code}; return DotmotionLive;`)();
  assert.equal(typeof api.createRuntime, "function");
  assert.equal(typeof api.mountCanvas, "function");
  assert.ok(code.length < 60_000, `bundle is ${code.length} bytes`);
});
