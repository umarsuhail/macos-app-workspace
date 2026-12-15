import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildKitDemos, generatedPath } from "../../scripts/build-kit-demos.mjs";

test("demos/_generated.ts matches the demo files (npm run build:kit-demos)", () => {
  assert.equal(readFileSync(generatedPath, "utf8").replace(/\r\n/g, "\n"), buildKitDemos());
});
