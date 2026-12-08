import assert from "node:assert/strict";
import { test } from "node:test";
import type { Prim, ShapePoint, SimParams } from "../../types";
import { encodePoints } from "../grid";
import { defaultSimParams } from "../params";
import { createRuntime, type LiveConfig } from "./core";

const POINTS: ShapePoint[] = Array.from({ length: 100 }, (_, i) => ({ x: (i % 10) * 8 - 36, y: Math.floor(i / 10) * 8 - 36, color: "#ffffff" }));

const config = (p: Partial<SimParams> = {}, extra: Partial<LiveConfig> = {}): LiveConfig => ({
  width: 400,
  height: 400,
  duration: 4,
  fps: 30,
  background: "#000000",
  radius: 0,
  layer: { x: 0, y: 0, opacity: 1 },
  params: { ...defaultSimParams(), shimmer: 0, ...p },
  points: encodePoints(POINTS, 8),
  ...extra,
});

const centre = (p: Prim) => (p.kind === "circle" ? [p.cx, p.cy] : p.kind === "rect" ? [p.x + p.w / 2, p.y + p.h / 2] : [(p.x1 + p.x2) / 2, (p.y1 + p.y2) / 2]);

/** Phase where a shape is fully formed with the default timeline. */
const HOLD_T = (0.35 + 0.15) * 4;

test("prim ids stay the same as time advances", () => {
  const rt = createRuntime(config({ mode: "stream", count: 50 }), {});
  rt.tick(0);
  const ids = rt.prims().map((p) => p.id);
  rt.tick(1.3);
  assert.deepEqual(rt.prims().map((p) => p.id), ids);
  assert.equal(ids.length, 50);
});

test("embedded points form the shape", () => {
  const rt = createRuntime(config(), {});
  rt.tick(HOLD_T);
  const prims = rt.prims();
  assert.equal(prims.length, 100);
  const [x, y] = centre(prims[0]);
  assert.ok(Math.abs(x - (200 - 36)) < 0.5 && Math.abs(y - (200 - 36)) < 0.5);
});

test("speed scales time, and replay goes back to the start", () => {
  const a = createRuntime(config(), { speed: 2 });
  const b = createRuntime(config(), { speed: 1 });
  a.tick(1);
  b.tick(2);
  assert.deepEqual(a.prims().map(centre), b.prims().map(centre));
  assert.ok(Math.abs(a.phase() - 0.5) < 1e-9);
  a.replay();
  assert.equal(a.phase(), 0);
});

function pushed(interaction: "repel" | "attract" | "none") {
  const rt = createRuntime(config(), { interaction, strength: 3000, radius: 60 });
  rt.tick(HOLD_T);
  const before = rt.prims().map(centre);
  // pointer just right of particle 0
  rt.pointer(before[0][0] + 10, before[0][1]);
  for (let i = 0; i < 6; i++) rt.tick(1 / 60);
  const after = rt.prims().map(centre);
  return after[0][0] - before[0][0];
}

test("repel pushes particles away from the pointer, attract pulls them in, none leaves them", () => {
  assert.ok(pushed("repel") < -0.5, `repel moved ${pushed("repel")}`);
  assert.ok(pushed("attract") > 0.5, `attract moved ${pushed("attract")}`);
  assert.ok(Math.abs(pushed("none")) < 1e-6);
});

test("particles spring back after the pointer leaves", () => {
  const rt = createRuntime(config({ shapeMode: "gatherOnly", gather: 0.2, hold: 0.7, dissolve: 0.1 }), { interaction: "repel", strength: 3000, radius: 60 });
  rt.tick(1.5);
  const home = rt.prims().map(centre)[0];
  rt.pointer(home[0] + 10, home[1]);
  for (let i = 0; i < 10; i++) rt.tick(1 / 60);
  rt.pointer(null, null);
  for (let i = 0; i < 120; i++) rt.tick(1 / 120);
  const back = rt.prims().map(centre)[0];
  assert.ok(Math.hypot(back[0] - home[0], back[1] - home[1]) < 0.5);
});

test("colours can be overridden", () => {
  const rt = createRuntime(config({ colors: ["#ffffff"] }), { colors: ["#ff0000"] });
  rt.tick(HOLD_T);
  assert.ok(rt.prims().every((p) => p.kind === "circle" && p.fill === "#ff0000"));
  rt.update({ colors: ["#00ff00"] });
  rt.tick(0);
  assert.ok(rt.prims().every((p) => p.kind === "circle" && p.fill === "#00ff00"));
});

test("a text override without a DOM keeps the embedded shape", () => {
  const rt = createRuntime(config(), { text: "HI" });
  rt.tick(HOLD_T);
  assert.equal(rt.prims().length, 100);
});

test("layer offset and opacity apply", () => {
  const rt = createRuntime(config({}, { layer: { x: 20, y: -10, opacity: 0.5 } }), {});
  rt.tick(HOLD_T);
  const p = rt.prims()[0];
  assert.ok(p.kind === "circle" && Math.abs(p.cx - (200 - 36 + 20)) < 0.5 && Math.abs(p.cy - (200 - 36 - 10)) < 0.5);
  assert.ok(p.o <= 0.5 + 1e-6);
});
