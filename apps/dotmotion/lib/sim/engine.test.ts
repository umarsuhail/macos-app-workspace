import assert from "node:assert/strict";
import { test } from "node:test";
import { bakeSamples } from "../bake";
import { defaultScene } from "../scene";
import type { Scene, SimParams } from "../types";
import { getFrames, simulate, type SimFrames } from "./engine";
import { defaultSimParams, EMIT_CAP } from "./params";

const SCENE = { width: 400, height: 400, duration: 4, fps: 30 };

const stream = (p: Partial<SimParams> = {}): SimParams => ({
  ...defaultSimParams(),
  mode: "stream",
  count: 200,
  emitter: "area",
  gravity: 40,
  wind: 15,
  gust: 0.5,
  turbulence: 60,
  swirl: 0.3,
  spin: 90,
  ...p,
});

function maxDiff(f: SimFrames, key: "x" | "y" | "o", a: number, b: number) {
  let m = 0;
  for (let i = 0; i < f.n; i++) m = Math.max(m, Math.abs(f[key][a * f.n + i] - f[key][b * f.n + i]));
  return m;
}

test("frame count matches the baker's sample count", () => {
  const f = simulate(stream(), SCENE);
  assert.equal(f.frames, bakeSamples({ ...defaultScene(), ...SCENE }) + 1);
});

test("stream: the first and last frames are identical, so the loop is seamless", () => {
  const f = simulate(stream(), SCENE);
  const last = f.frames - 1;
  for (const k of ["x", "y", "o"] as const) assert.ok(maxDiff(f, k, 0, last) < 0.01, `${k} differs by ${maxDiff(f, k, 0, last)}`);
});

test("stream: same seed gives the same frames, another seed differs", () => {
  const a = simulate(stream({ seed: 5 }), SCENE);
  const b = simulate(stream({ seed: 5 }), SCENE);
  const c = simulate(stream({ seed: 6 }), SCENE);
  assert.deepEqual(a.x, b.x);
  assert.notDeepEqual(a.x, c.x);
});

test("stream: gravity pulls visible particles down", () => {
  const f = simulate(stream({ gravity: 300, wind: 0, turbulence: 0, swirl: 0, speedMin: 0, speedMax: 0, lifeMin: 3.9, lifeMax: 4 }), SCENE);
  const meanY = (fr: number) => {
    let s = 0;
    let n = 0;
    for (let i = 0; i < f.n; i++)
      if (f.o[fr * f.n + i] > 0.05) {
        s += f.y[fr * f.n + i];
        n++;
      }
    return s / n;
  };
  // follow the same particles: compare each one's own position a few frames apart
  let down = 0;
  let total = 0;
  for (let i = 0; i < f.n; i++) {
    const a = 10 * f.n + i;
    const b = 14 * f.n + i;
    if (f.o[a] > 0.05 && f.o[b] > 0.05) {
      total++;
      if (f.y[b] > f.y[a]) down++;
    }
  }
  assert.ok(total > 0 && down / total > 0.9, `${down}/${total} moved down`);
  assert.ok(Number.isFinite(meanY(10)));
});

test("burst: every particle is gone by the end of the loop, even with a long lifetime", () => {
  const q = stream({ mode: "burst", bursts: [0.5], emitter: "point", lifeMin: 999, lifeMax: 999, speedMin: 50, speedMax: 120 });
  const f = simulate(q, SCENE);
  const last = f.frames - 1;
  for (let i = 0; i < f.n; i++) assert.equal(f.o[last * f.n + i], 0);
  const at = Math.round(0.6 * last);
  let visible = 0;
  for (let i = 0; i < f.n; i++) if (f.o[at * f.n + i] > 0) visible++;
  assert.ok(visible > 0);
  assert.equal(f.o[0], 0);
});

test("stream count is capped", () => {
  assert.ok(simulate(stream({ count: 99999 }), SCENE).n <= EMIT_CAP);
});

test("getFrames caches per params and scene timing", () => {
  const q = stream();
  const scene = { ...defaultScene(), ...SCENE } as Scene;
  const a = getFrames(q, scene);
  assert.equal(getFrames(q, scene), a);
  const longer = getFrames(q, { ...scene, duration: 6 });
  assert.notEqual(longer, a);
  assert.notEqual(longer.frames, a.frames);
  const faster = getFrames(q, { ...scene, fps: 60 });
  assert.notEqual(faster.frames, a.frames);
});

test("performance: 1,500 stream particles × 240 frames", () => {
  const t = performance.now();
  const f = simulate(stream({ count: 1500 }), { ...SCENE, fps: 60 });
  const ms = performance.now() - t;
  console.log(`stream 1500 × ${f.frames} frames: ${ms.toFixed(1)} ms`);
  assert.equal(f.frames, 241);
  assert.ok(ms < 150, `${ms} ms`);
});

test("getFrames recomputes when the points list changes, even at the same length", () => {
  const q: SimParams = { ...defaultSimParams(), mode: "shape" };
  const scene = { ...defaultScene(), ...SCENE } as Scene;
  const a = getFrames(q, scene, [{ x: 0, y: 0, color: "#fff" }]);
  const b = getFrames(q, scene, [{ x: 50, y: 0, color: "#fff" }]);
  assert.notEqual(a, b);
  const mid = Math.round((a.frames - 1) / 2);
  assert.notEqual(a.x[mid], b.x[mid]);
});

test("burst at phase 0: the first frame is still empty, like the last", () => {
  const f = simulate(stream({ mode: "burst", bursts: [0], emitter: "point", fadeIn: 0, lifeMin: 1, lifeMax: 2 }), SCENE);
  for (let i = 0; i < f.n; i++) assert.equal(f.o[i], 0);
  let later = 0;
  for (let i = 0; i < f.n; i++) later = Math.max(later, f.o[2 * f.n + i]);
  assert.ok(later > 0.3);
});

test("in the browser, rapid changes get a quick draft that is refined shortly after", async () => {
  const g = globalThis as { window?: unknown };
  g.window = {};
  try {
    const many = Array.from({ length: 3000 }, (_, i) => ({ x: (i % 60) * 4 - 120, y: Math.floor(i / 60) * 4 - 100, color: "#fff" }));
    const scene = { ...defaultScene(), ...SCENE, fps: 60 } as Scene;
    const full = sampleCountFor(scene);
    getFrames({ ...defaultSimParams(), mode: "shape", seed: 1 }, scene, many); // slow: marks "busy"
    const q2: SimParams = { ...defaultSimParams(), mode: "shape", seed: 2 };
    const draft = getFrames(q2, scene, many);
    assert.ok(draft.frames < full, `draft has ${draft.frames} frames`);
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(getFrames(q2, scene, many).frames, full);
  } finally {
    delete g.window;
  }
});

test("without a browser, frames are always full", () => {
  const scene = { ...defaultScene(), ...SCENE, fps: 60 } as Scene;
  const many = Array.from({ length: 3000 }, (_, i) => ({ x: (i % 60) * 4 - 120, y: Math.floor(i / 60) * 4 - 100, color: "#fff" }));
  getFrames({ ...defaultSimParams(), mode: "shape", seed: 3 }, scene, many);
  assert.equal(getFrames({ ...defaultSimParams(), mode: "shape", seed: 4 }, scene, many).frames, sampleCountFor(scene));
});

const sampleCountFor = (s: Scene) => bakeSamples(s) + 1;
