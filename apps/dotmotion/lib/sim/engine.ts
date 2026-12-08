/**
 * The particle simulation behind the Simulation layer.
 *
 * Particles never interact, so a particle's state depends only on its own
 * spawn and the time since. That makes every mode loop exactly:
 *  - stream: slot i respawns every L = duration / k seconds, and spawn j
 *    draws its randomness from (seed, i, j mod k), so spawn j + k is spawn j
 *    again, one loop later. Forces only depend on time through whole-number
 *    frequencies of the loop. The state is integrated in fixed steps measured
 *    from the spawn, so the loop's end and its start follow the same path.
 *  - burst: particles spawn at the burst time and die before the loop ends.
 *  - shape: starts and ends empty (see shape.ts).
 *
 * The result is a set of frames (one per bake sample) that the generator
 * interpolates, so the preview and every exporter see the same motion.
 */
import { hash, lerp, smoothstep, TAU } from "../math";
import type { Scene, ShapePoint, SimParams } from "../types";
import { clampSimParams } from "./params";
import { simulateShape } from "./shape";

export type SimScene = Pick<Scene, "width" | "height" | "duration" | "fps">;

export type SimFrames = {
  /** Particles (slots). */
  n: number;
  /** Frames over one loop; frame f is at phase f / (frames - 1). */
  frames: number;
  x: Float32Array;
  y: Float32Array;
  size: Float32Array;
  o: Float32Array;
  /** Degrees. */
  rot: Float32Array;
  /** 0–1 width scale, for confetti. */
  flip: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  /** Fixed per particle. */
  color: string[];
};

/** Same count as bake.ts's bakeSamples (not imported: bake → generators → here). */
export const sampleCount = (s: SimScene) => Math.min(240, Math.max(60, Math.round(s.fps * s.duration)));

/** Fixed integration step, seconds. */
export const DT = 1 / 120;

export function allocFrames(n: number, frames: number, color: string[] = []): SimFrames {
  const len = n * frames;
  return {
    n,
    frames,
    x: new Float32Array(len),
    y: new Float32Array(len),
    size: new Float32Array(len),
    o: new Float32Array(len),
    rot: new Float32Array(len),
    flip: new Float32Array(len).fill(1),
    vx: new Float32Array(len),
    vy: new Float32Array(len),
    color,
  };
}

/** Random number k (0–1) for particle i's spawn j. */
export const rand = (seed: number, i: number, j: number, k: number) => hash(seed, i, j, k);

export function pickColor(q: SimParams, i: number) {
  const list = q.colors.length ? q.colors : ["#ffffff"];
  return list[Math.floor(rand(q.seed, i, 9991, 0) * list.length) % list.length];
}

/** Size multiplier over a life (u = 0 → 1). */
export function sizeOverLife(mode: SimParams["sizeOverLife"], u: number) {
  switch (mode) {
    case "grow":
      return lerp(0.3, 1, u);
    case "shrink":
      return lerp(1, 0.2, u);
    case "pulse":
      return 0.75 + 0.25 * Math.sin(TAU * 2 * u);
    default:
      return 1;
  }
}

/** Fade in / out envelope over a life (u = 0 → 1). */
export function envelope(q: SimParams, u: number) {
  if (u < 0 || u >= 1) return 0;
  const fin = q.fadeIn > 0 ? smoothstep(0, q.fadeIn, u) : 1;
  const fout = q.fadeOut > 0 ? 1 - smoothstep(1 - q.fadeOut, 1, u) : 1;
  return fin * fout;
}

export type Body = { x: number; y: number; vx: number; vy: number; rot: number; spinRate: number };

/** Accelerations at time t. Time enters only through whole cycles of the loop. */
export function step(b: Body, q: SimParams, t: number, D: number, dt: number, ecx: number, ecy: number) {
  const w = (TAU * t) / D;
  let ax = q.wind * (1 + q.gust * Math.sin(2 * w)) - q.drag * b.vx;
  let ay = q.gravity - q.drag * b.vy;
  if (q.turbulence) {
    // curl of ψ = sin(x' + A)·cos(y' + B): swirly, divergence-free flow
    const s = Math.max(10, q.turbulenceScale);
    const xs = b.x / s + 1.3 * Math.sin(w);
    const ys = b.y / s + 1.3 * Math.cos(w);
    ax += q.turbulence * -Math.sin(xs) * Math.sin(ys);
    ay += q.turbulence * -Math.cos(xs) * Math.cos(ys);
  }
  if (q.swirl) {
    ax += -(b.y - ecy) * q.swirl;
    ay += (b.x - ecx) * q.swirl;
  }
  b.vx += ax * dt;
  b.vy += ay * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.rot += b.spinRate * dt;
}

type Spawn = Body & { life: number; o: number; size: number; flipRate: number };

function spawn(q: SimParams, i: number, j: number, sc: SimScene, ecx: number, ecy: number): Spawn {
  const r = (k: number) => rand(q.seed, i, j, k);
  let x = ecx;
  let y = ecy;
  switch (q.emitter) {
    case "line": {
      const a = (q.eAngle * Math.PI) / 180;
      const u = (r(1) - 0.5) * q.ew;
      x += Math.cos(a) * u;
      y += Math.sin(a) * u;
      break;
    }
    case "area":
      x = r(1) * sc.width;
      y = r(2) * sc.height;
      break;
    case "ring": {
      const a = r(1) * TAU;
      x += Math.cos(a) * q.ew;
      y += Math.sin(a) * q.ew;
      break;
    }
  }
  const angle = ((q.direction + (r(3) - 0.5) * q.spread) * Math.PI) / 180;
  const speed = lerp(q.speedMin, q.speedMax, r(4));
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    rot: r(5) * 360,
    spinRate: q.spin * (0.5 + r(6)) * (r(7) < 0.5 ? -1 : 1),
    life: lerp(q.lifeMin, q.lifeMax, r(8)),
    o: lerp(q.opacityMin, q.opacityMax, r(9)),
    size: lerp(q.sizeMin, q.sizeMax, Math.pow(r(10), 1.6)),
    flipRate: 0.6 + r(11) * 1.2,
  };
}

/** Writes one particle's state into frame f, `extra` seconds after the stored body. */
function write(out: SimFrames, f: number, i: number, q: SimParams, b: Body, s: Spawn, age: number, extra: number, visible: boolean) {
  const k = f * out.n + i;
  out.x[k] = b.x + b.vx * extra;
  out.y[k] = b.y + b.vy * extra;
  out.vx[k] = b.vx;
  out.vy[k] = b.vy;
  out.rot[k] = b.rot + b.spinRate * extra;
  const u = s.life > 0 ? age / s.life : 1;
  out.o[k] = visible ? s.o * envelope(q, u) : 0;
  out.size[k] = s.size * sizeOverLife(q.sizeOverLife, Math.min(1, Math.max(0, u)));
  out.flip[k] = Math.abs(Math.cos(TAU * s.flipRate * age));
}

function simulateEmit(q: SimParams, sc: SimScene): SimFrames {
  const n = q.count;
  const F = sampleCount(sc) + 1;
  const D = sc.duration;
  const ecx = sc.width / 2 + q.ex;
  const ecy = sc.height / 2 + q.ey;
  const out = allocFrames(n, F, Array.from({ length: n }, (_, i) => pickColor(q, i)));

  // stream timing
  const meanLife = Math.max(0.05, (q.lifeMin + q.lifeMax) / 2);
  const kLoops = Math.max(1, Math.round(D / meanLife));
  const L = D / kLoops;
  // burst timing
  const bursts = q.bursts.length ? q.bursts : [0];
  const perBurst = Math.ceil(n / bursts.length);
  const frameDt = D / (F - 1);

  for (let i = 0; i < n; i++) {
    let curJ = Number.NaN;
    let s: Spawn | null = null;
    let simT = 0;
    let spawnT = 0;
    let limit = Infinity;
    for (let f = 0; f < F; f++) {
      const t = (f / (F - 1)) * D;
      let j: number;
      if (q.mode === "stream") {
        const t0 = ((i + rand(q.seed, i, 0, 99)) / n) * L;
        j = Math.floor((t - t0) / L);
        spawnT = t0 + j * L;
      } else {
        j = 0;
        const b = Math.min(1, Math.max(0, bursts[Math.min(bursts.length - 1, Math.floor(i / perBurst))]));
        spawnT = b * D;
        limit = D - spawnT - frameDt; // gone before the loop ends
      }
      if (j !== curJ || !s) {
        const jm = q.mode === "stream" ? ((j % kLoops) + kLoops) % kLoops : 0;
        s = spawn(q, i, jm, sc, ecx, ecy);
        s.life = Math.min(s.life, q.mode === "stream" ? L : limit);
        simT = spawnT;
        curJ = j;
      }
      const age = t - spawnT;
      if (age < 0) {
        write(out, f, i, q, s, s, 0, 0, false);
        continue;
      }
      // whole steps only, aligned to the spawn; the remainder is extrapolated
      while (simT + DT <= t + 1e-9) {
        step(s, q, simT, D, DT, ecx, ecy);
        simT += DT;
      }
      // a burst is never visible at the instant it fires, so the loop starts empty like it ends
      const visible = age < s.life && (q.mode === "stream" || age > 0);
      write(out, f, i, q, s, s, age, t - simT, visible);
    }
  }
  return out;
}

export function simulate(qIn: SimParams, sc: SimScene, points?: ShapePoint[]): SimFrames {
  const q = clampSimParams(qIn);
  if (q.mode === "shape") return simulateShape(q, sc, points ?? []);
  return simulateEmit(q, sc);
}

const cache = new WeakMap<object, { key: string; frames: SimFrames; draft?: boolean }>();
const pointIds = new WeakMap<ShapePoint[], number>();
let nextPointId = 1;

/** Editor responsiveness: a simulation slower than this marks the editor busy… */
const SLOW_MS = 30;
/** …and changes within this long afterwards get a half-frame draft first. */
const BUSY_MS = 300;
const REFINE_MS = 250;
let busyUntil = 0;
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/**
 * simulate(), cached per params object, scene timing and points list.
 * In the browser, while settings change quickly after a slow simulation, it
 * returns a draft with half the frames and swaps in the full one shortly after.
 */
export function getFrames(q: SimParams, scene: SimScene, points?: ShapePoint[]): SimFrames {
  let pid = -1;
  if (points) {
    pid = pointIds.get(points) ?? nextPointId++;
    pointIds.set(points, pid);
  }
  const key = `${scene.width}x${scene.height}@${scene.duration}/${scene.fps}#${pid}`;
  const hit = cache.get(q);
  if (hit && hit.key === key) return hit.frames;

  const browser = typeof window !== "undefined";
  if (browser && now() < busyUntil) {
    const draft = simulate(q, { ...scene, fps: scene.fps / 2 }, points);
    cache.set(q, { key, frames: draft, draft: true });
    setTimeout(() => {
      const entry = cache.get(q);
      if (entry?.draft && entry.key === key) cache.set(q, { key, frames: simulate(q, scene, points) });
    }, REFINE_MS);
    busyUntil = now() + BUSY_MS;
    return draft;
  }

  const t0 = now();
  const frames = simulate(q, scene, points);
  if (browser && now() - t0 > SLOW_MS) busyUntil = now() + BUSY_MS;
  cache.set(q, { key, frames });
  return frames;
}
