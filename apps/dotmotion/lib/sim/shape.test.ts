import assert from "node:assert/strict";
import { test } from "node:test";
import type { ShapePoint, SimParams } from "../types";
import { simulate, type SimFrames } from "./engine";
import { defaultSimParams } from "./params";

const SCENE = { width: 400, height: 400, duration: 4, fps: 30 };

/** 100 points on a 10×10 grid, 8px apart, centred. */
const GRID: ShapePoint[] = Array.from({ length: 100 }, (_, i) => ({ x: (i % 10) * 8 - 36, y: Math.floor(i / 10) * 8 - 36, color: "#ffffff" }));

const shape = (p: Partial<SimParams> = {}): SimParams => ({ ...defaultSimParams(), mode: "shape", shimmer: 0, ...p });
const frameAt = (f: SimFrames, phase: number) => Math.round(phase * (f.frames - 1));
const targetX = (i: number) => SCENE.width / 2 + GRID[i].x;
const targetY = (i: number) => SCENE.height / 2 + GRID[i].y;

test("full: invisible at the first and last frame", () => {
  const f = simulate(shape(), SCENE, GRID);
  assert.equal(f.n, 100);
  const last = f.frames - 1;
  for (let i = 0; i < f.n; i++) {
    assert.equal(f.o[i], 0);
    assert.equal(f.o[last * f.n + i], 0);
  }
});

test("full: every particle sits on its target in the middle of the hold", () => {
  const q = shape();
  const f = simulate(q, SCENE, GRID);
  assert.equal(f.n, 100);
  const fr = frameAt(f, q.gather + q.hold / 2);
  for (let i = 0; i < f.n; i++) {
    const k = fr * f.n + i;
    assert.ok(Math.hypot(f.x[k] - targetX(i), f.y[k] - targetY(i)) < 0.5, `particle ${i} is off target`);
    assert.ok(f.o[k] > 0.3);
  }
});

test("overshoot: some particle passes its target during gather", () => {
  const f = simulate(shape({ overshoot: true, scatter: "center", stagger: "random" }), SCENE, GRID);
  const end = frameAt(f, 0.35);
  let passed = false;
  for (let i = 0; i < f.n && !passed; i++) {
    const sx = f.x[i] - targetX(i);
    const sy = f.y[i] - targetY(i);
    for (let fr = 1; fr <= end && !passed; fr++) {
      const k = fr * f.n + i;
      // past the target: the offset from it points the other way than at the start
      if ((f.x[k] - targetX(i)) * sx + (f.y[k] - targetY(i)) * sy < -1) passed = true;
    }
  }
  assert.ok(passed);
});

test("sweep stagger at 0°: the left column arrives before the right column", () => {
  const f = simulate(shape({ stagger: "sweep", sweepAngle: 0 }), SCENE, GRID);
  const arrival = (i: number) => {
    for (let fr = 0; fr < f.frames; fr++) {
      const k = fr * f.n + i;
      if (Math.hypot(f.x[k] - targetX(i), f.y[k] - targetY(i)) < 0.5) return fr;
    }
    return Infinity;
  };
  assert.ok(arrival(0) < arrival(9), `left ${arrival(0)} vs right ${arrival(9)}`);
});

test("dissolveOnly: formed early in the loop", () => {
  const f = simulate(shape({ shapeMode: "dissolveOnly" }), SCENE, GRID);
  assert.equal(f.n, 100);
  const fr = frameAt(f, 0.1);
  for (let i = 0; i < f.n; i++) assert.ok(Math.hypot(f.x[fr * f.n + i] - targetX(i), f.y[fr * f.n + i] - targetY(i)) < 0.5);
});

test("no points: empty frames, no throw", () => {
  const f = simulate(shape(), SCENE, []);
  assert.equal(f.n, 0);
});

test("performance: 3,000 shape particles × 240 frames", () => {
  const many: ShapePoint[] = Array.from({ length: 3000 }, (_, i) => ({ x: (i % 60) * 4 - 120, y: Math.floor(i / 60) * 4 - 100, color: "#fff" }));
  const t = performance.now();
  const f = simulate(shape({ shimmer: 0.3 }), { ...SCENE, fps: 60 }, many);
  const ms = performance.now() - t;
  console.log(`shape 3000 × ${f.frames} frames: ${ms.toFixed(1)} ms`);
  assert.equal(f.n, 3000);
  assert.ok(ms < 150, `${ms} ms`);
});
