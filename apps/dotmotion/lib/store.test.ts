import assert from "node:assert/strict";
import { test } from "node:test";
import { useStore } from "./store";

test("store changes can be undone and redone, and a slider drag is one step", () => {
  const { getState } = useStore;
  const start = getState().scene;
  getState().addLayer("dotGrid");
  const added = getState().scene;
  const id = getState().selectedId!;
  getState().patchParams(id, { amount: 0.2 });
  getState().patchParams(id, { amount: 0.4 });
  getState().patchParams(id, { amount: 0.6 });

  getState().undo();
  assert.equal(getState().scene, added);
  assert.equal(getState().selectedId, id);
  getState().undo();
  assert.equal(getState().scene, start);
  assert.notEqual(getState().selectedId, id);

  getState().redo();
  getState().redo();
  const layer = getState().scene.layers.find((l) => l.id === id)!;
  assert.equal((layer.params as { amount: number }).amount, 0.6);
  assert.equal(getState().history.future.length, 0);
});
