# Dotmotion: Simulation layer, shape assembly and preset library

Date: 2026-12-08 · App: `apps/dotmotion`

## Intent

Bring the core of Figma's **Particle Factory** plugin into Dotmotion: particles that
**assemble into text or a logo**, **dissolve** out of it, and a library of ready-made
**effects** (confetti, sparkles, fire, snow, stars, sakura). Like Particle Factory, effects
are physics simulations that get baked into keyframes, so they work in all of Dotmotion's
exports (SVG, React, React Native, Lottie, HTML, GIF, video).

## Goals

1. A new layer type, **Simulation** (`type: "sim"`), with three modes:
   - **Shape**: particles gather into text or an uploaded logo, hold, then dissolve.
   - **Stream**: a continuous emitter (snow, embers, sakura, rising sparkles).
   - **Burst**: one or more bursts per loop (confetti cannon, firework sparkle).
2. **Text source**: text, font, weight, size, letter spacing, line height, several lines of text.
3. **Logo source**: upload an SVG, PNG, JPG or WebP. It is sampled into dots that keep the
   logo's colours, with an option to ignore a solid background.
4. **About 20 effect presets plus 4 shape presets**, in a new "Effects" gallery that adds a
   ready-tuned Simulation layer.
5. Every animation **loops seamlessly** and **exports through the existing baker** without
   changes to the exporters.

## Non-goals (this round)

- Mouse or touch interaction, and a live "React/HTML component" export for it (stage 3, later).
- Morphing between several shapes, for example text → logo → text. This is a natural next step:
  the Shape mode is built so a list of targets can be added later.
- New primitive kinds (paths, stars, gradients, blur). Exporters stay unchanged.
- Drawing the uploaded image itself. The formed logo is made of dots.

## Anti-goals (would count as failure even if it "works")

- A loop with a visible jump at the restart.
- An editor that stutters while you drag a slider. The simulation must stay interactive.
- Share links or saved scenes that grow by hundreds of KB because a logo was embedded.
- Breaking existing layers, templates or saved scenes.

## Constraints from the current code

- Generators are pure functions of phase `p` (0–1). Each must return the **same prims with
  the same ids at every phase** (`lib/generators.ts` header). `bake()` samples
  `bakeSamples(scene)` frames (60–240) and simplifies the tracks.
- The prims are `circle`, `rect` (with `rot` and `rx`) and `line`. **Colours are fixed per
  prim**; only numeric attributes animate (`cx, cy, r, o, x, y, w, h, rx, rot, x1…y2, sw`).
- Invisible stretches (`o ≈ 0`) cost no keyframes, and prims that are never visible are
  dropped (`bake.ts`). So a fixed pool of particles whose dead slots sit at `o = 0` is cheap.
- The scene is saved in localStorage (`dotmotion-v1`) and in share links (`encodeScene`, a
  base64 URL hash). Layer params must stay small.
- The tsParticles live export applies only to `particles` layers. It stays that way.

## Approaches considered

1. **Formulas only.** Extend the existing phase-formula generators. Loops are seamless and the
   change is small, but confetti and fire look fake and nothing feels physical. Rejected:
   it doesn't match what the user wants from Particle Factory.
2. **Simulation layer, baked (chosen).** A deterministic per-particle simulation (gravity, wind,
   drag, turbulence, spin) computed at a fixed time step, cached as frames and sampled by phase.
   It produces ordinary prims, so the baker and every exporter work unchanged. It is the closest
   match to Particle Factory, and existing layers are untouched.
3. **Formulas for ambient effects, simulation for bursts.** It might give the best result per
   effect, but it needs two engines and two sets of controls. Rejected as needless complexity.

The user picked approach 2, building stage 1 (simulation and shapes) and stage 2 (presets), with stage 3 (interaction) later.

## Design

### Seamless loops

Particles never interact with each other, so each particle's path depends only on its own
start state and time. That makes all three modes loop exactly:

- **Stream**: a fixed pool of `N` slots. Slot `i` respawns every `L` seconds, where
  `L = duration / k` for a whole number `k ≥ 1` chosen so that `L` is close to the requested
  lifetime. Spawn times are offset per slot. The random start state of spawn number `j` is
  seeded by `(seed, i, j mod k)`, so the pattern repeats exactly every loop. Turbulence and wind
  gusts use only time-periodic inputs (`sin/cos(TAU · m · p)` with whole-number `m`). Particles
  that are mid-flight at the loop boundary continue into the next loop: simulate from
  `t = −L` (a warm-up) so frame 0 already contains them.
- **Burst**: bursts happen at chosen times within the loop. Every particle must fade out before
  the end of the loop. The UI limits lifetime + burst time to at most the duration and warns
  otherwise. The loop starts and ends empty.
- **Shape**: starts empty or faint and scattered, then **gather → hold → dissolve → empty**. It
  ends as it began.

### The Shape mode timeline (fractions of the loop, set by the user)

- `gather` (default 0.35): each particle travels from its scatter point to its target along an
  eased path, delayed by a stagger (random, by distance from the centre, or as a left→right
  sweep). Turbulence offsets the path and fades to 0 on arrival, so the shape forms exactly.
  Particles fade in over the first part of their flight. Optional **overshoot**: a slight
  spring past the target that settles.
- `hold` (default 0.3): the shape stays formed, with an optional **shimmer** (tiny periodic
  jitter and twinkle in opacity, using whole-number frequencies).
- `dissolve` (default 0.35): particles leave in a sweep (direction picked by the user, or from
  the centre outwards). They are driven by the force simulation (wind, explode, turbulence,
  gravity) and fade out before the loop ends.
- **Scatter from** (where gathering particles start): random across the canvas, burst from the
  centre, in from the edges, rain from the top, vortex (spiral in).
- A **Dissolve only** option (hold → dissolve → fade back in while formed) for "image dissolve"
  presets. A **Gather only** option (scatter → form → hold, then fade the whole shape out).

### Shape sources

- **Text**: draw on an offscreen canvas with the chosen font (the system stack plus the
  fonts already bundled with Dotmotion), weight, size, letter spacing and line height. Then
  sample the alpha channel on a grid with pitch = density. Text is re-sampled from params at any
  time, so no points are stored.
- **Logo**: on upload, rasterise the file (SVG via `<img>` of the file's object URL) to fit
  the chosen size, then sample alpha and colour on the grid.
  - **Ignore background**: treat pixels close to the corner colour as empty.
  - **Colours**: the logo's own, one colour, or a gradient across the shape.
  - **Storage**: only the sampled result is saved, never the image. It is stored compactly: grid
    size, a small palette of up to 16 colours, and the cells as a run-length-encoded string. The
    target is under about 20 KB for a typical logo.
  - The original file is kept in memory for the session only, so density can be changed and
    re-sampled. After a reload, the density control says "re-upload the logo to change density".
- Particle count = the number of sampled points, capped at 3,000. Above the cap, points are
  thinned evenly and the UI shows a warning.

### Particle look (all modes)

- **Shapes**: dot (circle), square, confetti (rect with spin and a "flip" made by animating its
  width), petal (rounded rect with flutter rotation), sparkle (two crossed `line` prims whose
  length twinkles), streak (a `line` aligned to its velocity, for shooting stars and warp).
- **Size**: min/max, plus size over life (grow, shrink, pulse).
- **Opacity**: min/max, plus fade in and fade out over life.
- **Colour**: a palette with one colour picked per particle at spawn. Because a colour can't
  change over a particle's life, fire uses a yellow/orange/red palette with short lifetimes and
  fade-outs.
- **Glow** (optional): one extra larger, low-opacity circle per particle. It doubles the prim
  count, and the UI says so.

### Forces and emission (Stream and Burst modes)

- **Emitter**: point, line (top, bottom, left or right edge, or a custom line), area (the whole
  canvas), or ring. Set its position and size.
- **Emission**: particle count (pool size), lifetime (min/max), burst times and particles per
  burst.
- **Launch**: speed (min/max), direction, spread angle.
- **Forces**: gravity, wind (with periodic gusts), drag, turbulence (strength and scale, periodic
  in time), swirl (vortex around a point), spin (rotation speed for confetti and petals).
- **Seed**: the same settings always give the same animation.

### Engine and performance

- `lib/sim/` holds the module:
  - `simulate(params, scene) → Frames`: a `Float32Array` per attribute, `[frame][particle]`,
    at `bakeSamples(scene)` frames over one loop, with a fixed sub-step for stability.
  - `samplePoints(source) → points` for text and logos.
  - Compact encode/decode for stored logo points.
- The generator `sim(q, c)` looks up the cached frames at phase `p`, interpolating linearly
  between neighbouring frames, and emits prims with stable ids `layer.id + "." + i`
  (sparkles and glow add a suffix).
- Frames are cached in a `WeakMap` on the params object, like `particleCache` in
  `generators.ts`, keyed on scene size, fps and duration. Moving a slider recomputes them.
  The budget is under about 30 ms for 3,000 particles × 240 frames. If a computation is over
  budget, the preview shows the last good frames until the new ones are ready.
- Hidden or dead slots sit at `o = 0`, so the baker drops their keyframes.
- **Export size warnings**: the Export dialog already counts keyframes (`keyframeCount`).
  Simulation layers should show a clear warning for SVG and Lottie above a threshold, and
  suggest fewer particles, lower density or GIF/video.

### UI

- **Add layer**: a "Simulation" entry in `AddLayer` (via `LAYER_INFO`).
- **Effects gallery**: a new sidebar section under Templates, using the same tile grid and
  thumbnail renderer. Clicking a tile adds a pre-tuned Simulation layer to the current scene (it
  doesn't replace the scene). The gallery has a tab or filter by category.
- **Inspector**: a new `sim` case in `Params`, grouped into collapsible groups: Mode & Source
  (text fields, or the logo upload button and drop zone), Timeline (Shape mode), Emitter
  (Stream/Burst), Forces, Look, Seed. It reuses the existing controls in `components/controls.tsx`.

### Presets (in `lib/sim/presets.ts`)

| Category | Presets |
|---|---|
| Confetti | Confetti burst (centre cannon), Side cannons, Confetti rain, Gold celebration |
| Sparkles | Twinkle field, Glitter fall, Firework sparkle, Magic dust swirl |
| Fire | Campfire, Rising embers, Candle flame, Torch with sparks |
| Snow | Gentle snow, Blizzard (wind), Snow globe swirl |
| Stars | Twinkling night sky, Starfield warp, Shooting stars |
| Sakura | Falling petals, Petal breeze (gusts) |
| Shapes | Text assemble, Logo assemble (prompts for upload), Text explode, Logo dissolve |

That makes 20 effect presets plus 4 shape presets. Each is a named bundle of `SimParams` and is
tuned by eye in the preview.

### Compatibility

- Adding `"sim"` to `Layer` and `LayerType` is additive. Existing saved scenes and share links
  load unchanged. `decodeScene` needs no change.
- The tsParticles export ignores `sim` layers, as it already filters to `particles`.

## Left to the builder

- The exact names of `SimParams` fields, and how they are grouped in the Inspector.
- The integration scheme (semi-implicit Euler with a fixed sub-step is fine) and the noise function.
- The exact preset values, tuned by eye.
- The format of the compact point encoding, as long as it meets the size target.
- Whether the simulation runs on the main thread or in a worker. Start on the main thread, and
  move to a worker only if the budget above isn't met.

## Calls made by the assistant (not discussed with the user)

- Effects are added as **layers** in the current scene, not as whole-scene templates.
- **Morph between shapes** is left for later. The Shape mode is built for one target.
- Logo images are **not stored**, only the sampled dots. Changing density after a reload needs
  the logo uploaded again.
- Caps: 3,000 particles for Shape mode, 1,500 for Stream and Burst. Glow is opt-in because it
  doubles the prim count.
- Colours don't change over a particle's life, because of the export model. Fire uses a
  palette per particle instead.
