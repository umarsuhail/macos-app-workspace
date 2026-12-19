// The repo is an npm workspace: shared code lives in packages/<name>, and the root
// installs and tests it together with the apps.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const readJson = (file: string) => JSON.parse(readFileSync(new URL(file, root), "utf8"));

test("package.json declares packages/* as npm workspaces", () => {
  assert.deepEqual(readJson("package.json").workspaces, ["packages/*"]);
});

test("the lockfile records the same workspaces, so npm ci installs them", () => {
  assert.deepEqual(readJson("package-lock.json").packages[""].workspaces, ["packages/*"]);
});

test("npm stays the only package manager", () => {
  for (const lockfile of ["pnpm-lock.yaml", "pnpm-workspace.yaml", "yarn.lock", "bun.lock", "bun.lockb"]) {
    assert.equal(existsSync(new URL(lockfile, root)), false, `${lockfile} should not exist`);
  }
});

test("npm test runs the tests inside packages/", () => {
  assert.match(readJson("package.json").scripts.test, /"packages\/\*\*\/\*\.test\.ts"/);
});
