import assert from "node:assert/strict";
import { test } from "node:test";
import { bake, keyframeCount } from "../bake";
import { layerPrims, type Ctx } from "../generators";
import { defaultScene, LAYER_INFO, makeLayer } from "../scene";
import type { Layer, Prim, Scene, ShapePoint, SimLook, SimParams } from "../types";
import { clampSimParams, defaultSimParams, EMIT_CAP } from "./params";
import { sim } from "./prims";

test("a new sim layer is registered and renders without throwing", () => {
  const layer = makeLayer("sim");
  assert.equal(layer.type, "sim");
  assert.equal(LAYER_INFO.sim.label, "Simulation");
  const scene = { ...defaultScene(), layers: [layer] };
  assert.ok(Array.isArray(layerPrims(layer, scene, 0.5)));
});

test("clampSimParams caps count and normalises the timeline", () => {
  const q = clampSimParams({ ...defaultSimParams(), mode: "stream", count: 99999, gather: 1, hold: 1, dissolve: 2 });
  assert.equal(q.count, EMIT_CAP);
  assert.ok(Math.abs(q.gather + q.hold + q.dissolve - 1) < 1e-9);
});

const ctx = (p: number): Ctx => ({ W: 400, H: 400, cx: 200, cy: 200, p, id: (s) => `L.${s}`, scene: { width: 400, height: 400, duration: 4, fps: 30 } });
const streamQ = (p: Partial<SimParams> = {}): SimParams => ({ ...defaultSimParams(), mode: "stream", count: 40, spin: 120, ...p });
const ids = (prims: Prim[]) => prims.map((p) => `${p.kind}:${p.id}`);

for (const look of ["dot", "square", "confetti", "petal", "sparkle", "streak"] as SimLook[]) {
  test(`${look}: same prims and ids at every phase`, () => {
    const q = streamQ({ look });
    const a = sim(q, ctx(0));
    assert.ok(a.length >= 40);
    assert.deepEqual(ids(sim(q, ctx(0.33))), ids(a));
    assert.deepEqual(ids(sim(q, ctx(0.77))), ids(a));
  });
}

test("glow adds one halo per particle, drawn first", () => {
  const plain = sim(streamQ(), ctx(0.5));
  const glow = sim(streamQ({ glow: true }), ctx(0.5));
  assert.equal(glow.length, plain.length * 2);
  assert.ok(glow[0].id.endsWith("g"));
  assert.ok(!glow[1].id.endsWith("g"));
});

test("a scene with a stream sim layer bakes to keyframed prims", () => {
  const layer = { ...makeLayer("sim"), params: streamQ() } as Layer;
  const scene: Scene = { ...defaultScene(), layers: [layer] };
  const baked = bake(scene);
  assert.ok(baked.prims.length > 0);
  assert.ok(keyframeCount(baked) > 0);
});

test("a shape with no points gives no prims, and bakes to nothing", () => {
  const q: SimParams = { ...defaultSimParams(), source: { ...defaultSimParams().source, text: "" } as SimParams["source"] };
  assert.deepEqual(sim(q, ctx(0.5), () => []), []);
  const layer = { ...makeLayer("sim"), params: q } as Layer;
  // no browser canvas here: text resolves to no points
  assert.equal(bake({ ...defaultScene(), layers: [layer] }).prims.length, 0);
});

test("shape points come from the provider", () => {
  const pts: ShapePoint[] = [{ x: 0, y: 0, color: "#ff0000" }, { x: 10, y: 0, color: "#00ff00" }];
  const q: SimParams = { ...defaultSimParams(), colorMode: "source", shimmer: 0 };
  const prims = sim(q, ctx(0.5), () => pts);
  assert.equal(prims.length, 2);
  assert.deepEqual(prims.map((p) => (p.kind === "circle" ? p.fill : "")), ["#ff0000", "#00ff00"]);
});

test("layer offset moves every prim", () => {
  const base = { ...makeLayer("sim"), params: streamQ() } as Layer;
  const scene: Scene = { ...defaultScene(), layers: [base] };
  const a = layerPrims(base, scene, 0.4);
  const b = layerPrims({ ...base, x: 30, y: -10 }, scene, 0.4);
  assert.ok(a.some((p) => p.kind === "circle"));
  a.forEach((p, i) => {
    const q = b[i];
    if (p.kind === "circle" && q.kind === "circle") {
      assert.ok(Math.abs(q.cx - p.cx - 30) < 1e-6 && Math.abs(q.cy - p.cy + 10) < 1e-6);
    }
  });
});
