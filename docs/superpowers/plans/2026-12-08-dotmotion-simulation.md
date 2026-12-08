# Dotmotion Simulation Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Simulation" layer to Dotmotion: particles that assemble into text or a logo and dissolve, plus stream and burst emitters, with a gallery of 20 effect presets and 4 shape presets. It all exports through the existing baker.

**Architecture:** A deterministic per-particle simulation in `apps/dotmotion/lib/sim/`. It is computed once per parameter set into `Float32Array` frames, cached in a `WeakMap`, and sampled by phase in a new `sim` generator that returns ordinary `circle`, `rect` and `line` prims with stable ids. Loops are exact by construction (periodic slots, bursts that end empty, shapes that start and end empty). Canvas-only code (text and logo rasterising) is thin browser glue around a pure grid sampler.

**Tech Stack:** Next 16.5, React 19.3, TypeScript, zustand, Tailwind v4 (scoped). Tests use `node:test` + `node:assert/strict`, run through `tsx` (added as a direct devDependency).

**Spec:** `docs/superpowers/specs/2026-12-08-dotmotion-simulation-design.md`

## Global Constraints

- Generators must return the **same prims, same ids, same count at every phase** (`lib/generators.ts` header).
- Prim colours are fixed per prim; only numeric attributes animate. Exporters are **not** modified.
- Particle caps: **3,000** for Shape mode, **1,500** for Stream and Burst.
- Logo storage: sampled dots only, never the image. The encoded string is under about **20 KB** for a typical logo, with a palette of up to **16** colours.
- Performance budget: under about **30 ms** to simulate 3,000 particles × 240 frames on a dev machine.
- Shape timeline defaults: gather **0.35**, hold **0.3**, dissolve **0.35**.
- Adding `"sim"` to `Layer` is additive. Existing saved scenes and share links (`dotmotion-v1`, `decodeScene`) load unchanged.
- The tsParticles export stays limited to `particles` layers.
- Follow the existing code style in `apps/dotmotion` (2-space indent, double quotes, `cx()` for classes, controls from `components/controls.tsx`).

## Review Focus

1. **Empty source:** text `""`, or a logo with no opaque pixels. The layer shows nothing and nothing throws. `sim()` returns `[]` and `bake()` skips it. Test in Task 4.
2. **Scene timing changes after the layer exists** (duration, fps, width/height). The cache must recompute and must not serve stale frames of the wrong length. Test in Task 3.
3. **Burst lifetime longer than the time left in the loop.** The engine clamps the lifetime so every burst particle is at `o = 0` by `p = 1`, so the loop doesn't pop. Test in Task 3.
4. **Huge logo or tiny density.** Points are thinned evenly to 3,000 and `thinned: true` is reported, so the UI can warn. Test in Task 2.
5. **JPG logo on a solid background.** With `ignoreBackground`, pixels within tolerance of the corner colour are empty; without it they are kept. Test in Task 2.

---

## File Structure

```
apps/dotmotion/lib/
  types.ts                  MODIFY  add SimParams, ShapeSource, SimLook…; add "sim" to Layer
  scene.ts                  MODIFY  LAYER_INFO.sim, makeLayer("sim") defaults
  generators.ts             MODIFY  dispatch layer.type "sim" → sim()
  sim/
    params.ts               CREATE  defaultSimParams(), caps, clampSimParams()
    grid.ts                 CREATE  sampleGrid() (pure), thinPoints(), encodePoints()/decodePoints()
    grid.test.ts            CREATE
    engine.ts               CREATE  simulate() → SimFrames, getFrames() cache; stream/burst + shape
    engine.test.ts          CREATE
    prims.ts                CREATE  sim(q, c) generator: frames → prims per look
    prims.test.ts           CREATE
    sources.ts              CREATE  browser: rasteriseText(), rasteriseLogo(), shapePoints() + session image cache
    presets.ts              CREATE  SIM_PRESETS (20 effects + 4 shapes)
    presets.test.ts         CREATE
apps/dotmotion/components/
  SimInspector.tsx          CREATE  the "sim" settings panel (keeps Inspector.tsx from growing)
  Inspector.tsx             MODIFY  case "sim" → <SimInspector/>
  Sidebar.tsx               MODIFY  add <Effects/> gallery
  Editor.tsx                MODIFY  render the "Effects" section
  ExportDialog.tsx          MODIFY  heavy-export warning for sim layers
package.json                MODIFY  devDependency tsx, "test" script
```

---

### Task 1: Test runner, types and an empty Simulation layer

**Files:**
- Modify: `package.json`, `apps/dotmotion/lib/types.ts`, `apps/dotmotion/lib/scene.ts`, `apps/dotmotion/lib/generators.ts`
- Create: `apps/dotmotion/lib/sim/params.ts`, `apps/dotmotion/lib/sim/prims.ts` (stub), `apps/dotmotion/lib/sim/prims.test.ts`

**Interfaces:**
- Produces (in `types.ts`):
```ts
export type SimMode = "shape" | "stream" | "burst";
export type SimLook = "dot" | "square" | "confetti" | "petal" | "sparkle" | "streak";
export type ShapeSource =
  | { kind: "text"; text: string; font: string; weight: number; size: number; letterSpacing: number; lineHeight: number }
  | { kind: "logo"; name: string; size: number; ignoreBackground: boolean; data: string };
export type ShapePoint = { x: number; y: number; color: string }; // px, relative to layer centre
export type SimParams = {
  mode: SimMode; seed: number;
  look: SimLook; sizeMin: number; sizeMax: number; sizeOverLife: "none" | "grow" | "shrink" | "pulse";
  opacityMin: number; opacityMax: number; fadeIn: number; fadeOut: number; // fractions of a life
  colors: string[]; colorMode: "palette" | "source" | "gradient"; glow: boolean;
  count: number; emitter: "point" | "line" | "area" | "ring"; ex: number; ey: number; ew: number; eAngle: number;
  lifeMin: number; lifeMax: number;  // seconds
  bursts: number[];                  // phases 0–1
  speedMin: number; speedMax: number; direction: number; spread: number; // px/s, degrees
  gravity: number; wind: number; gust: number; drag: number;
  turbulence: number; turbulenceScale: number; swirl: number; spin: number;
  source: ShapeSource; density: number;
  gather: number; hold: number; dissolve: number;
  shapeMode: "full" | "gatherOnly" | "dissolveOnly";
  stagger: "random" | "radial" | "sweep"; sweepAngle: number;
  scatter: "random" | "center" | "edges" | "rain" | "vortex";
  overshoot: boolean; shimmer: number;
  dissolveForce: "wind" | "explode" | "turbulence" | "gravity";
};
// Layer union gains: | (Base & { type: "sim"; params: SimParams })
```
- Produces (in `sim/params.ts`): `SHAPE_CAP = 3000`, `EMIT_CAP = 1500`, `defaultSimParams(): SimParams` (mode `"shape"`, text source `"HELLO"`, font `"system-ui"`, weight 800, size 120, density 6, look `"dot"`, the timeline defaults from the Global Constraints), `clampSimParams(q: SimParams): SimParams` (applies caps; keeps `gather + hold + dissolve === 1` by normalising).
- Produces (in `sim/prims.ts`): `sim(q: SimParams, c: Ctx): Prim[]`. It is a stub returning `[]` in this task. Export the `Ctx` type from `generators.ts` so `prims.ts` can import it.

- [ ] **Step 1: Add the test runner.** `npm install --save-exact --save-dev tsx@4.23.15`, and add the script `"test": "tsx --test \"apps/**/*.test.ts\""` to `package.json`.

- [ ] **Step 2: Write the failing test** in `sim/prims.test.ts`:
```ts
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
```

- [ ] **Step 3: Run it to make sure it fails.** Run `npm test`. Expected: FAIL (`LAYER_INFO.sim` undefined, or a type/import error).

- [ ] **Step 4: Implement it.** Add the types; `LAYER_INFO.sim = { label: "Simulation", hint: "Particles that form text or a logo, or flow like confetti, fire and snow" }`; a `makeLayer` case `"sim"` using `defaultSimParams()`; params.ts; the `sim()` stub; and the `case "sim"` in `layerPrims`. Add a temporary `case "sim": return <Section title="Simulation"><p className="text-sm text-muted">Settings coming.</p></Section>` in `Inspector.tsx` `Params` so the switch stays exhaustive.

- [ ] **Step 5: Run the tests, typecheck and lint.** Run `npm test && npx tsc --noEmit -p . && npx eslint apps/dotmotion`. Expected: all pass.

- [ ] **Step 6: Commit.** `git add package.json package-lock.json apps/dotmotion/lib apps/dotmotion/components/Inspector.tsx && git commit -m "feat(dotmotion): add empty Simulation layer type and test runner"`

---

### Task 2: Grid sampler and compact point encoding

**Files:**
- Create: `apps/dotmotion/lib/sim/grid.ts`, `apps/dotmotion/lib/sim/grid.test.ts`

**Interfaces:**
- Consumes: `ShapePoint`, `SHAPE_CAP` (Task 1).
- Produces:
```ts
export type Pixels = { width: number; height: number; data: Uint8ClampedArray | number[] }; // RGBA, like ImageData
export function sampleGrid(px: Pixels, pitch: number, opts: { ignoreBackground: boolean; alphaMin?: number /*default 128*/; bgTolerance?: number /*default 40, RGB distance*/ }): ShapePoint[];
export function thinPoints(points: ShapePoint[], cap: number): { points: ShapePoint[]; thinned: boolean };
export function encodePoints(points: ShapePoint[], pitch: number): string;
export function decodePoints(data: string): ShapePoint[];
```
`sampleGrid` samples the centre of each `pitch × pitch` cell. It returns points centred on the image centre, with colour `#rrggbb` from that pixel. The background colour is the top-left pixel. `thinPoints` keeps every `k`-th point in a stable order, so the shape thins evenly. `encodePoints` quantises colours to up to 16 palette entries (nearest-colour merge) and stores `{v:1,pitch,cols,rows,ox,oy,palette,cells}`, where `cells` is a run-length string over the grid. It returns JSON; the format is the builder's choice but must round-trip.

- [ ] **Step 1: Write the failing tests:**
  - `sampleGrid on a 20×20 image with an opaque 10×10 square in the middle and pitch 2 gives 25 points, all within ±5px of centre, colour of the square`
  - `transparent pixels are skipped (alpha < 128)`
  - `ignoreBackground: a solid white JPG-like image with a red square → only red points; without it → white points too` (Review Focus 5)
  - `no opaque pixels → []` (Review Focus 1)
  - `thinPoints(10_000 points, 3000) → 3000 points, thinned: true; 500 points → unchanged, thinned: false` (Review Focus 4)
  - `decodePoints(encodePoints(p, pitch)) deep-equals p (positions exact, colours within the 16-colour palette)`
  - `encoding 3000 points in 3 colours is under 20_000 characters`

- [ ] **Step 2: Run them to make sure they fail.** Run `npm test`. Expected: FAIL (module not found).

- [ ] **Step 3: Implement `grid.ts`** to the signatures above.

- [ ] **Step 4: Run them to make sure they pass.** Run `npm test`. Expected: PASS.

- [ ] **Step 5: Commit.** `git commit -m "feat(dotmotion): grid sampler and compact point encoding for shape particles"`

---

### Task 3: Simulation engine, stream and burst

**Files:**
- Create: `apps/dotmotion/lib/sim/engine.ts`, `apps/dotmotion/lib/sim/engine.test.ts`

**Interfaces:**
- Consumes: `SimParams`, `clampSimParams` (Task 1); `rng`, `hash`, `TAU`, `clamp`, `lerp` from `lib/math.ts`; `bakeSamples` from `lib/bake.ts`.
- Produces:
```ts
export type SimFrames = {
  n: number;          // particles (slots)
  frames: number;     // sample count + 1; frame f is at phase f/(frames-1)
  x: Float32Array; y: Float32Array; size: Float32Array; o: Float32Array; rot: Float32Array;
  flip: Float32Array; // 0–1 width scale, for confetti
  vx: Float32Array; vy: Float32Array; // for streak direction
  color: string[];    // per particle, fixed
};
// index of particle i at frame f: f * n + i
export function simulate(q: SimParams, scene: { width: number; height: number; duration: number; fps: number }, points?: ShapePoint[]): SimFrames;
export function getFrames(q: SimParams, scene: Scene, points?: ShapePoint[]): SimFrames; // WeakMap cache on q, keyed `${w}x${h}@${duration}/${fps}` + points length
```
Coordinates are px in scene space with (0,0) at the top-left. Stream and burst only in this task: shape mode returns zero particles until Task 4.

The algorithm for seamless loops, which the tests do not fully determine:
```
Stream: k = max(1, round(duration / mean(lifeMin, lifeMax))); L = duration / k.
  Slot i spawns at t0_i = (i / n) * L + j*L for j ∈ ℤ. Spawn j's randomness: rng(hash(seed, i, mod(j, k))).
  For each sample time t, the slot's current spawn is j = floor((t - t0_i) / L); integrate its
  state from spawn to age (t - spawnTime) with a fixed dt = 1/120 s (semi-implicit Euler).
  Because no particle depends on another, the state at t = 0 equals the state at t = duration.
  Each particle's life within L is lerp(lifeMin, lifeMax, r) ≤ L; it is at o = 0 after its life.
Burst: for each burst phase b, particles of that burst spawn at t = b*duration; life is clamped to
  ≤ duration*(1-b) - fadeOut margin, so o = 0 at p = 1.
Forces: v += (gravity ŷ + wind·(1 + gust·sin(TAU·2·t/duration)) x̂ + turbulence·curl(x/scale, y/scale, sin/cos(TAU·t/duration)) − drag·v + swirl(perpendicular around ex,ey)) · dt
Opacity: lerp(opacityMin, opacityMax, r) × fade-in/out envelope over life. Size: lerp(sizeMin,sizeMax,r^1.6) × sizeOverLife.
rot += spin·dt (spin sign random per particle); flip = |cos(TAU·flipRate·age)| for "confetti".
```
For speed, integrate each slot incrementally across sample times. Don't restart from spawn for every frame.

- [ ] **Step 1: Write the failing tests:**
  - `stream: frame 0 and the last frame are equal for x, y, o (max abs diff < 0.01)` (seamless loop)
  - `stream: the same params and seed give identical arrays; a different seed differs`
  - `stream with gravity 300 and speed 0: mean y of visible particles increases between frames 10 and 20`
  - `burst at phase 0.5 with lifeMax 999: every o at the last frame is 0, and some o > 0 at phase 0.6` (Review Focus 3)
  - `count is capped at EMIT_CAP` (`n ≤ 1500`)
  - `getFrames returns the cached object for the same q and scene, and a new one with frames.length changed after scene.duration or fps changes` (Review Focus 2)
  - `performance: 1,500 stream particles × 240 frames simulates in < 150 ms` (a generous bound against the 30 ms target, so CI isn't flaky; log the measured time)

- [ ] **Step 2: Run them to make sure they fail.** Run `npm test`. Expected: FAIL (module not found).

- [ ] **Step 3: Implement `engine.ts`** (stream and burst branches, plus the cache).

- [ ] **Step 4: Run them to make sure they pass.** Run `npm test`. Expected: PASS, with the measured time logged.

- [ ] **Step 5: Commit.** `git commit -m "feat(dotmotion): deterministic seamless particle simulation (stream, burst)"`

---

### Task 4: Shape mode: gather, hold, dissolve

**Files:**
- Modify: `apps/dotmotion/lib/sim/engine.ts`, `apps/dotmotion/lib/sim/engine.test.ts`

**Interfaces:**
- Consumes: `simulate(q, scene, points)` (Task 3); `ShapePoint[]` positions relative to the layer centre (the engine adds the scene centre).
- Produces: shape-mode frames, with `n = min(points.length, SHAPE_CAP)`.

The timeline (phase fractions `g = gather`, `h = hold`, `d = dissolve`; `shapeMode` picks which run):
```
delay_i ∈ [0, 0.4·g] from stagger: random → r; radial → dist(target, centre)/maxDist; sweep → projection on sweepAngle, normalised.
Gather (p in [0, g]): u = clamp((p - delay_i) / (g - delay_i)); pos = lerp(scatter_i, target_i, ease(u)) + turbulenceOffset·(1-u);
  ease = overshoot ? back : easeInOut; o = lerp(0, base_o, smoothstep(0, 0.3, u)).
Hold (p in (g, g+h]): pos = target + shimmer·(small periodic jitter, whole-number frequencies); o = base_o·(1 - shimmer·0.3·twinkle).
Dissolve (p in (g+h, 1]): each particle leaves at its own delay (same stagger) and is integrated with the force set by
  dissolveForce (wind: +x push; explode: radial out from centre; turbulence: curl noise; gravity: +y), then fades to o = 0 by p = 1.
Scatter start points: random → uniform in the canvas; center → small disc at centre; edges → nearest canvas edge beyond the border;
  rain → above the top edge at the target's x; vortex → on a ring of radius 0.6·max(W,H) at angle(target) + TAU·0.75.
gatherOnly: gather → hold for the rest of the loop, with o fading to 0 over the last 10%.
dissolveOnly: starts formed (o = 0 → base over the first 5%), holds, dissolves, then fades back in formed for the last 10%.
```

- [ ] **Step 1: Write the failing tests** (100 points on a 10×10 grid as the shape):
  - `full: o is 0 for every particle at frame 0 and at the last frame`
  - `full: at phase gather + hold/2, every particle is within 0.5px of its target (shimmer 0)`
  - `overshoot: at some phase during gather, at least one particle has passed its target along its path`
  - `stagger "sweep" with sweepAngle 0: the left-most particles arrive before the right-most`
  - `dissolveOnly: at phase 0.1 particles are at their targets`
  - `0 points → n = 0, and simulate does not throw` (Review Focus 1)
  - `performance: 3,000 shape particles × 240 frames < 150 ms` (log the measured time)

- [ ] **Step 2: Run them to make sure they fail.** Run `npm test`. Expected: the shape tests FAIL.

- [ ] **Step 3: Implement the shape branch of `simulate`.**

- [ ] **Step 4: Run them to make sure they pass.** Run `npm test`. Expected: PASS.

- [ ] **Step 5: Commit.** `git commit -m "feat(dotmotion): shape mode — gather, hold and dissolve into text or logo points"`

---

### Task 5: The `sim` generator: frames → prims

**Files:**
- Modify: `apps/dotmotion/lib/sim/prims.ts`, `apps/dotmotion/lib/sim/prims.test.ts`

**Interfaces:**
- Consumes: `getFrames` (Task 3); `decodePoints` (Task 2); a points provider for text, `shapePointsSync(q.source, q.density): ShapePoint[] | null`. It is exported from `sources.ts` in Task 6. Until then, `prims.ts` takes an optional `pointsFor?: (q) => ShapePoint[] | null`, defaulting to decoding `source.data` for logos and returning `null` for text. Tests pass points through that argument.
- Produces: `sim(q: SimParams, c: Ctx, pointsFor?: (q: SimParams) => ShapePoint[] | null): Prim[]`.
  - Linear interpolation between frames at `c.p`.
  - Ids: `${c.id(i)}`, with suffix `g` for glow and `a`/`b` for the two sparkle lines.
  - Looks:

| Look | Prims |
|---|---|
| `dot` | circle, r = size/2 |
| `square` | rect, rot |
| `confetti` | rect w = size·flip, h = size·0.6, rot |
| `petal` | rect rx = size·0.5, w = size, h = size·0.6, rot |
| `sparkle` | two lines of length size·(0.5 + 0.5·o), crossing at 45° |
| `streak` | line from (x,y) to (x − vx·k, y − vy·k), with k so the length is ≈ 4·size |

  - Glow: an extra circle of r = size·1.6 and o = o·0.25, emitted **before** its particle.
  - Colours: `palette` → `color[i]`; `source` → the point colour; `gradient` → interpolate `colors` across the target x range.

- [ ] **Step 1: Write the failing tests:**
  - `prim count and ids are identical at phases 0, 0.33, 0.77 for each look` (loop over all 6 looks)
  - `glow doubles the prim count, and glow ids end in "g"`
  - `bake() of a scene with one stream sim layer returns prims with tracks, and keyframeCount > 0`
  - `empty text points → sim() returns []`, and `bake()` of that scene has 0 prims (Review Focus 1)
  - `layer x/y offset moves every prim` (via `layerPrims`)

- [ ] **Step 2: Run them to make sure they fail.** Run `npm test`. Expected: FAIL (the stub returns `[]`).

- [ ] **Step 3: Implement `sim()`.**

- [ ] **Step 4: Run them to make sure they pass, and look at it in the browser.** Run `npm test`. Expected: PASS. Then open Dotmotion on the running dev server, add a Simulation layer, switch the mode in the temporary state (via the browser devtools store or a preset) and confirm the dots move.

- [ ] **Step 5: Commit.** `git commit -m "feat(dotmotion): render simulation frames as prims (dot, square, confetti, petal, sparkle, streak, glow)"`

---

### Task 6: Text and logo sources (browser)

**Files:**
- Create: `apps/dotmotion/lib/sim/sources.ts`
- Modify: `apps/dotmotion/lib/sim/prims.ts` (use the real provider by default)

**Interfaces:**
- Consumes: `sampleGrid`, `thinPoints`, `encodePoints`, `decodePoints` (Task 2).
- Produces:
```ts
export function shapePointsSync(source: ShapeSource, density: number): ShapePoint[] | null; // text: rasterise + sample (cached by JSON key); logo: decodePoints(source.data)
export async function rasteriseLogo(file: File, size: number, density: number, ignoreBackground: boolean): Promise<{ data: string; count: number; thinned: boolean }>;
export function resampleLogo(layerId: string, size: number, density: number, ignoreBackground: boolean): Promise<{ data: string; count: number; thinned: boolean } | null>; // null when the session has no file for this layer
export function rememberLogoFile(layerId: string, file: File): void; // session-only Map
export const SIM_FONTS: { value: string; label: string }[]; // system-ui, serif, monospace + Dotmotion's bundled families
```
Text: on an `OffscreenCanvas` (falling back to `document.createElement("canvas")`), set the font as `${weight} ${size}px ${font}` and draw each line centred, with `letterSpacing` via `ctx.letterSpacing` and the line height. Read `getImageData`, then `sampleGrid(…, density, { ignoreBackground: false })`, then `thinPoints(…, SHAPE_CAP)`. Wait for `document.fonts.ready` before the first rasterise. Cache results by `JSON.stringify(source) + density`.

Logo: `createImageBitmap(file)`. For SVG, use an `<img>` from `URL.createObjectURL(file)`, then `decode()`. Fit it into `size × size` keeping the aspect ratio, then sample, thin and encode.

- [ ] **Step 1: Implement `sources.ts`** to the signatures above, and make `sim()` default `pointsFor` to `shapePointsSync`.

- [ ] **Step 2: Verify in the browser** on the dev server. The default Simulation layer (text `HELLO`) visibly gathers, holds and dissolves. Changing the font, weight, size or density updates the preview. Run `npx tsc --noEmit -p . && npx eslint apps/dotmotion`. Expected: clean.

- [ ] **Step 3: Commit.** `git commit -m "feat(dotmotion): text and logo sources for shape particles"`

---

### Task 7: Simulation settings panel and export warning

**Files:**
- Create: `apps/dotmotion/components/SimInspector.tsx`
- Modify: `apps/dotmotion/components/Inspector.tsx` (replace the placeholder with `<SimInspector layer={layer} />`), `apps/dotmotion/components/ExportDialog.tsx`

**Interfaces:**
- Consumes: `useStore().patchParams`; `rasteriseLogo`, `resampleLogo`, `rememberLogoFile`, `SIM_FONTS` (Task 6); the controls `Section`, `Segmented`, `Slider`, `Toggle`, `TextField`, `ColorList` (from Inspector.tsx: export it), `ColorField`.
- Produces: `export function SimInspector({ layer }: { layer: Extract<Layer, { type: "sim" }> })`.

Sections, shown by mode:
- **Mode:** `Segmented` with Shape, Stream, Burst.
- **Source** (Shape mode):
  - Text / Logo toggle.
  - Text: a multi-line text field, font, weight (100–900, step 100), size (20–400), letter spacing, line height.
  - Logo: an "Upload logo" button and drop zone (`accept=".svg,.png,.jpg,.jpeg,.webp"`), size, "Ignore background", and the file name.
  - Density (2–20 px).
  - Shows the particle count and a "thinned to 3,000" warning when it applies.
  - After a reload with no session file, the density slider for a logo is disabled with the hint "Re-upload the logo to change density".
- **Timeline** (Shape mode):
  - Gather / Hold / Dissolve sliders (renormalised), and shape mode (Full, Gather only, Dissolve only).
  - Stagger with sweep angle, scatter from, overshoot, shimmer, dissolve force.
- **Emitter** (Stream/Burst):
  - Emitter type, x/y/size/angle, count (≤ 1,500), and lifetime min/max (s).
  - Bursts (a list of phases with add/remove, Burst only).
  - Speed min/max, direction, spread.
- **Forces:** gravity, wind, gust, drag, turbulence, turbulence scale, swirl, spin.
- **Look:**
  - Particle shape: Dot, Square, Confetti, Petal, Sparkle, Streak.
  - Size min/max, size over life, opacity min/max, fade in/out.
  - Colour mode, with Source shown only for a logo source, plus the colour list.
  - Glow, with the hint "doubles the number of shapes".
- **Seed.**

Export warning: in `ExportDialog`, when the scene has a sim layer and `keyframeCount(baked) > 50_000`, show above the SVG, React, React Native, Lottie and HTML panels: "This animation has N keyframes — the file will be large. Lower the particle count or density, or export GIF/video."

- [ ] **Step 1: Implement `SimInspector.tsx`, the Inspector wiring and the export warning.**

- [ ] **Step 2: Verify in the browser.**
  - Every control changes the preview.
  - Upload a transparent PNG and a JPG with a white background: "Ignore background" removes the white dots.
  - Upload an SVG logo.
  - Reload the page: the logo shape persists, and its density slider shows the re-upload hint.
  - A 3,000-dot shape shows the SVG export warning.
  - Run `npx tsc --noEmit -p . && npx eslint apps/dotmotion && npm test`. Expected: clean, with tests passing.

- [ ] **Step 3: Commit.** `git commit -m "feat(dotmotion): simulation settings panel, logo upload and heavy-export warning"`

---

### Task 8: Presets and the Effects gallery

**Files:**
- Create: `apps/dotmotion/lib/sim/presets.ts`, `apps/dotmotion/lib/sim/presets.test.ts`
- Modify: `apps/dotmotion/components/Sidebar.tsx` (add `Effects`), `apps/dotmotion/components/Editor.tsx` (a `Section title="Effects"` under Templates), `apps/dotmotion/lib/store.ts` (`addLayerWith(type, overrides)`, which adds a layer with a name and params and selects it)

**Interfaces:**
- Consumes: `makeLayer(type, overrides)` (scene.ts), `defaultSimParams` (Task 1), `getFrames` (Task 3), `bake`.
- Produces:
```ts
export type SimCategory = "confetti" | "sparkles" | "fire" | "snow" | "stars" | "sakura" | "shapes";
export type SimPreset = { id: string; title: string; category: SimCategory; params: Partial<SimParams>; needsLogo?: boolean };
export const SIM_PRESETS: SimPreset[]; // exactly the 24 below
export function presetLayer(preset: SimPreset): Layer; // makeLayer("sim", { name: preset.title, params: preset.params })
```
The presets, ids in kebab-case:

| Category | Presets |
|---|---|
| Confetti | Confetti burst, Side cannons, Confetti rain, Gold celebration |
| Sparkles | Twinkle field, Glitter fall, Firework sparkle, Magic dust swirl |
| Fire | Campfire, Rising embers, Candle flame, Torch with sparks |
| Snow | Gentle snow, Blizzard, Snow globe swirl |
| Stars | Twinkling night sky, Starfield warp, Shooting stars |
| Sakura | Falling petals, Petal breeze |
| Shapes | Text assemble, Logo assemble (`needsLogo`), Text explode, Logo dissolve (`needsLogo`, dissolveOnly) |

Logo presets start from text `"LOGO"`, so the thumbnail renders. Clicking one adds the layer and scrolls the Inspector to the upload control. Tune every preset by eye in the preview.

The gallery reuses `Thumb` from `Sidebar.tsx` on a scene `{ ...defaultScene-sized blank, layers: [presetLayer(p)] }`, plus a category `Segmented` filter defaulting to All. Clicking a tile calls `addLayerWith("sim", …)`, which adds the layer and does not replace the scene.

- [ ] **Step 1: Write the failing tests:**
  - `there are 24 presets with unique ids, and 20 of them are not in "shapes"`
  - for every preset: `presetLayer(p)` → `clampSimParams` leaves the count within caps; `getFrames` at 400×400 / 4 s / 30 fps has frame 0 ≈ the last frame (max abs diff in x, y, o < 0.01); some particle has o > 0.05 at some frame; `bake()` succeeds
  - `burst presets: every o at the last frame is 0`

- [ ] **Step 2: Run them to make sure they fail.** Run `npm test`. Expected: FAIL (module not found).

- [ ] **Step 3: Implement `presets.ts`, `addLayerWith`, the `Effects` gallery and the Editor section.** Tune the values in the browser.

- [ ] **Step 4: Run the tests, then check in the browser.** Run `npm test && npx tsc --noEmit -p . && npx eslint apps/dotmotion`. Expected: all pass. In the browser:
  - every tile shows a recognisable thumbnail;
  - clicking adds a layer to the current scene;
  - GIF and Lottie export of "Confetti burst" and "Text assemble" plays and loops with no jump.

- [ ] **Step 5: Commit.** `git commit -m "feat(dotmotion): effects gallery with 20 effect presets and 4 shape presets"`
