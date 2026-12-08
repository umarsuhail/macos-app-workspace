import assert from "node:assert/strict";
import { test } from "node:test";
import { transform } from "esbuild";
import { defaultScene, makeLayer } from "../scene";
import { encodePoints } from "../sim/grid";
import { defaultSimParams } from "../sim/params";
import type { Layer, Scene, ShapePoint } from "../types";
import { liveConfig, toLiveNative, toLiveReact } from "./live";
import { LIVE_RUNTIME } from "./live-runtime.generated";

const POINTS: ShapePoint[] = Array.from({ length: 3000 }, (_, i) => ({ x: (i % 60) * 4 - 120, y: Math.floor(i / 60) * 4 - 100, color: i % 2 ? "#ff8800" : "#ffffff" }));
const scene: Scene = { ...defaultScene(), name: "Logo particles" };
const textLayer = { ...makeLayer("sim"), params: { ...defaultSimParams(), density: 4 } } as Extract<Layer, { type: "sim" }>;
const logoLayer = {
  ...makeLayer("sim"),
  params: { ...defaultSimParams(), density: 4, source: { kind: "logo", name: "me.svg", size: 240, ignoreBackground: false, data: encodePoints(POINTS, 4) } },
} as Extract<Layer, { type: "sim" }>;

test("liveConfig embeds text points and the scene", () => {
  const c = liveConfig(scene, textLayer, POINTS.slice(0, 10));
  assert.equal(c.width, scene.width);
  assert.equal(c.duration, scene.duration);
  assert.ok(c.points && c.points.length > 0);
});

test("liveConfig reuses a logo's stored dots and doesn't store them twice", () => {
  const c = liveConfig(scene, logoLayer, null);
  assert.equal(c.points, logoLayer.params.source.kind === "logo" ? logoLayer.params.source.data : "");
  assert.equal(c.params.source.kind === "logo" && c.params.source.data, "");
});

test("the embedded runtime animates an exported config", () => {
  const api = new Function(`${LIVE_RUNTIME}; return DotmotionLive;`)();
  const rt = api.createRuntime(liveConfig(scene, logoLayer, null), { interaction: "repel" });
  rt.tick(2);
  assert.equal(rt.prims().length, 3000);
});

for (const [label, make, needs] of [
  ["Next.js", toLiveReact, "\"use client\""],
  ["React Native", toLiveNative, "@shopify/react-native-skia"],
] as const) {
  test(`${label} component compiles as TSX and names itself`, async () => {
    const code = make(scene, liveConfig(scene, logoLayer, null));
    assert.ok(code.includes(needs));
    assert.ok(code.includes("export function LogoParticles("));
    assert.ok(code.includes("export default LogoParticles"));
    await transform(code, { loader: "tsx", jsx: "automatic" }); // throws on syntax errors
    assert.ok(code.length < 100_000, `${code.length} bytes`);
  });
}
