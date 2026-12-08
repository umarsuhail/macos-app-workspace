import assert from "node:assert/strict";
import { test } from "node:test";
import { bake } from "../bake";
import { defaultScene } from "../scene";
import type { Scene, ShapePoint, SimParams } from "../types";
import { simulate } from "./engine";
import { clampSimParams, EMIT_CAP, SHAPE_CAP } from "./params";
import { presetLayer, resetSimParams, SIM_PRESETS } from "./presets";
import { defaultSimParams } from "./params";

const SCENE = { width: 400, height: 400, duration: 4, fps: 30 };
/** Stand-in for text points (no canvas in tests). */
const POINTS: ShapePoint[] = Array.from({ length: 400 }, (_, i) => ({ x: (i % 40) * 5 - 100, y: Math.floor(i / 40) * 5 - 25, color: "#ffffff" }));

test("36 presets with unique ids, 20 of them effects", () => {
  assert.equal(SIM_PRESETS.length, 36);
  assert.equal(new Set(SIM_PRESETS.map((p) => p.id)).size, 36);
  assert.equal(SIM_PRESETS.filter((p) => p.category !== "shapes").length, 20);
});

for (const preset of SIM_PRESETS) {
  test(`preset "${preset.title}" is valid, visible and loops seamlessly`, () => {
    const layer = presetLayer(preset);
    assert.equal(layer.type, "sim");
    assert.equal(layer.name, preset.title);
    const q = (layer as Extract<typeof layer, { type: "sim" }>).params as SimParams;
    const c = clampSimParams(q);
    assert.ok(c.count <= (q.mode === "shape" ? SHAPE_CAP : EMIT_CAP));

    const f = simulate(q, SCENE, POINTS);
    assert.ok(f.n > 0);
    const last = f.frames - 1;
    let maxDiff = 0;
    let maxO = 0;
    for (let i = 0; i < f.n; i++) {
      for (const k of ["x", "y", "o"] as const) {
        const a = f[k][i];
        const b = f[k][last * f.n + i];
        // positions only matter while visible
        if (k !== "o" && f.o[i] < 1e-3 && f.o[last * f.n + i] < 1e-3) continue;
        maxDiff = Math.max(maxDiff, Math.abs(a - b));
      }
      for (let fr = 0; fr < f.frames; fr++) maxO = Math.max(maxO, f.o[fr * f.n + i]);
    }
    assert.ok(maxDiff < 0.01, `loop seam differs by ${maxDiff}`);
    assert.ok(maxO > 0.05, "never visible");
    if (q.mode === "burst") for (let i = 0; i < f.n; i++) assert.equal(f.o[last * f.n + i], 0);

    const scene: Scene = { ...defaultScene(), ...SCENE, layers: [layer] };
    assert.doesNotThrow(() => bake(scene));
  });
}

test("the shape presets together use every shape feature", () => {
  const shapes = SIM_PRESETS.filter((p) => p.category === "shapes").map((p) => ({ ...defaultSimParams(), ...p.params }));
  const used = <K extends keyof SimParams>(k: K) => new Set(shapes.map((q) => q[k]));
  for (const v of ["random", "center", "edges", "rain", "vortex"]) assert.ok(used("scatter").has(v as never), `scatter ${v}`);
  for (const v of ["random", "radial", "sweep"]) assert.ok(used("stagger").has(v as never), `stagger ${v}`);
  for (const v of ["turbulence", "wind", "explode", "gravity"]) assert.ok(used("dissolveForce").has(v as never), `dissolve ${v}`);
  for (const v of ["full", "gatherOnly", "dissolveOnly"]) assert.ok(used("shapeMode").has(v as never), `play ${v}`);
  for (const v of ["dot", "square", "confetti", "petal", "sparkle", "streak"]) assert.ok(used("look").has(v as never), `look ${v}`);
  for (const v of ["none", "grow", "shrink", "pulse"]) assert.ok(used("sizeOverLife").has(v as never), `size ${v}`);
  for (const v of ["palette", "gradient", "source"]) assert.ok(used("colorMode").has(v as never), `colour ${v}`);
  assert.ok(used("glow").has(true) && used("overshoot").has(true));
  assert.ok(shapes.some((q) => q.shimmer >= 0.6), "strong shimmer");
  assert.ok(shapes.some((q) => q.spin > 0), "spin");
  assert.ok(shapes.some((q) => q.source.kind === "text" && q.source.text.includes("\n")), "multi-line text");
  assert.ok(new Set(shapes.map((q) => (q.source.kind === "text" ? q.source.font : ""))).size >= 4, "several fonts");
});

test("presetLayer remembers its preset", () => {
  const layer = presetLayer(SIM_PRESETS[0]);
  assert.equal(layer.type === "sim" && layer.params.preset, SIM_PRESETS[0].id);
});

test("reset returns a preset layer to its preset, keeping its text or logo", () => {
  const preset = SIM_PRESETS.find((p) => p.id === "vortex-title")!;
  const layer = presetLayer(preset);
  if (layer.type !== "sim") throw new Error("not a sim layer");
  const logo = { kind: "logo", name: "me.svg", size: 300, ignoreBackground: true, data: "{}" } as const;
  const edited: SimParams = { ...layer.params, scatter: "rain", look: "petal", seed: 999, source: logo, density: 9 };
  const reset = resetSimParams(edited);
  assert.equal(reset.scatter, preset.params.scatter);
  assert.equal(reset.look, preset.params.look ?? defaultSimParams().look);
  assert.equal(reset.seed, preset.params.seed ?? defaultSimParams().seed);
  assert.deepEqual(reset.source, logo);
  assert.equal(reset.density, 9);
  assert.equal(reset.preset, "vortex-title");
});

test("reset without a preset returns to the defaults, keeping text or logo", () => {
  const edited: SimParams = { ...defaultSimParams(), mode: "burst", gravity: 500, glow: true, source: { ...defaultSimParams().source, text: "MINE" } as SimParams["source"] };
  const reset = resetSimParams(edited);
  assert.deepEqual({ ...reset, source: null }, { ...defaultSimParams(), source: null });
  assert.equal(reset.source.kind === "text" && reset.source.text, "MINE");
});
