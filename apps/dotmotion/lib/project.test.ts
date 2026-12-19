import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyHistory, record, redo, undo } from "./history";
import { atlasJson, parseSceneFile, removeSaved, sceneFile, spriteLayout, upsertSaved } from "./project";
import { defaultScene, TEMPLATES } from "./scene";

/* Undo and redo */

test("each separate change can be undone and redone in order", () => {
  let history = emptyHistory<string>();
  history = record(history, "a", null, 0);
  history = record(history, "b", null, 10_000);
  const first = undo(history, "c")!;
  assert.equal(first.value, "b");
  const second = undo(first.history, first.value)!;
  assert.equal(second.value, "a");
  assert.equal(undo(second.history, second.value), null);
  const again = redo(second.history, second.value)!;
  assert.equal(again.value, "b");
  assert.equal(redo(redo(again.history, again.value)!.history, "c"), null);
});

test("quick changes to the same setting become one step, like dragging a slider", () => {
  let history = emptyHistory<number>();
  history = record(history, 1, "params:l1:size", 0);
  history = record(history, 2, "params:l1:size", 100);
  history = record(history, 3, "params:l1:size", 200);
  assert.equal(history.past.length, 1);
  history = record(history, 4, "params:l1:color", 300);
  assert.equal(history.past.length, 2);
  history = record(history, 5, "params:l1:color", 5_000);
  assert.equal(history.past.length, 3);
});

test("a new change after undoing clears what could be redone, and history is capped", () => {
  let history = emptyHistory<number>();
  history = record(history, 1, null, 0);
  const undone = undo(history, 2)!;
  history = record(undone.history, 1, null, 1);
  assert.equal(history.future.length, 0);
  for (let index = 0; index < 150; index++) history = record(history, index, null, index * 1000);
  assert.equal(history.past.length, 100);
  assert.equal(history.past.at(-1), 149);
});

test("undoing ends a run of quick changes, so the next one is its own step", () => {
  let history = record(emptyHistory<number>(), 1, "k", 0);
  const undone = undo(history, 2)!;
  history = record(undone.history, 1, "k", 100);
  assert.equal(history.past.length, 1);
  assert.equal(history.lastKey, "k");
});

/* Scene files */

test("a saved scene file opens to the same scene", () => {
  const scene = TEMPLATES[1].make();
  assert.deepEqual(parseSceneFile(sceneFile(scene)), scene);
});

test("a bare scene, as in a share link, opens too", () => {
  const scene = defaultScene();
  assert.deepEqual(parseSceneFile(JSON.stringify(scene)), scene);
});

test("files that aren't scenes are turned down with a reason", () => {
  assert.throws(() => parseSceneFile("not json"), /isn't a Dotmotion scene/);
  assert.throws(() => parseSceneFile(JSON.stringify({ dotmotion: 1, scene: { width: 0, height: 10, layers: [] } })), /size/);
  assert.throws(() => parseSceneFile(JSON.stringify({ ...defaultScene(), layers: [{ id: "x", type: "teapot", params: {} }] })), /teapot/);
  assert.throws(() => parseSceneFile(JSON.stringify({ dotmotion: 99, scene: defaultScene() })), /newer/);
});

/* The scenes library */

test("saving to the library adds a new scene or updates the one with that id", () => {
  const scene = defaultScene();
  let list = upsertSaved([], scene, 1000);
  assert.equal(list.length, 1);
  assert.equal(list[0].name, scene.name);
  const id = list[0].id;
  list = upsertSaved(list, { ...scene, name: "Renamed" }, 2000, id);
  assert.deepEqual(list.map(item => [item.id, item.name, item.savedAt]), [[id, "Renamed", 2000]]);
  list = upsertSaved(list, scene, 3000);
  assert.equal(list.length, 2);
  assert.equal(list[0].savedAt, 3000);
  assert.equal(removeSaved(list, id).length, 1);
});

/* Sprite sheets */

test("spriteLayout fits the frames in rows no wider than the limit", () => {
  assert.deepEqual(spriteLayout(48, 200, 100, 4096), { cols: 20, rows: 3, width: 4000, height: 300 });
  assert.deepEqual(spriteLayout(4, 200, 100, 4096), { cols: 4, rows: 1, width: 800, height: 100 });
  assert.deepEqual(spriteLayout(10, 5000, 100, 4096), { cols: 1, rows: 10, width: 5000, height: 1000 });
});

test("the atlas lists each frame where it sits, with timing and an animation", () => {
  const atlas = atlasJson({ name: "Loader", frames: 3, frameWidth: 50, frameHeight: 40, cols: 2, fps: 25, image: "loader.png" });
  assert.deepEqual(Object.keys(atlas.frames), ["loader-000", "loader-001", "loader-002"]);
  assert.deepEqual(atlas.frames["loader-002"].frame, { x: 0, y: 40, w: 50, h: 40 });
  assert.equal(atlas.frames["loader-001"].duration, 40);
  assert.deepEqual(atlas.animations, { loader: ["loader-000", "loader-001", "loader-002"] });
  assert.deepEqual(atlas.meta.size, { w: 100, h: 80 });
  assert.equal(atlas.meta.image, "loader.png");
});
