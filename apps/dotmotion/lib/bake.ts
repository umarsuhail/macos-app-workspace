/**
 * Bake: sample the scene over one loop and turn every changing number into a
 * keyframe track. Redundant keyframes (on a straight line) are removed, so
 * the exported files stay small. All exporters work from this result.
 */
import { scenePrims } from "./generators";
import type { Baked, BakedPrim, Prim, Scene, Track } from "./types";

const NUMERIC: Record<Prim["kind"], string[]> = {
  circle: ["cx", "cy", "r", "o", "sw"],
  rect: ["x", "y", "w", "h", "rx", "o", "rot", "sw"],
  line: ["x1", "y1", "x2", "y2", "o", "sw"],
};

/** Allowed error when dropping a keyframe, per attribute (scaled by the quality setting). */
const TOL: Record<string, number> = { o: 0.012, rot: 0.5 };
const tolFor = (attr: string, k: number) => (TOL[attr] ?? 0.5) * k;

/** Decimal places kept, per attribute. */
export const precision = (attr: string) => (attr === "o" ? 3 : attr === "rot" ? 1 : 1);
export const round = (v: number, d: number) => {
  const m = 10 ** d;
  return Math.round(v * m) / m;
};

/** Ramer–Douglas–Peucker on (time, value): keep only keyframes that matter. */
function simplify(times: number[], values: number[], tol: number): Track {
  const keep = new Uint8Array(times.length);
  keep[0] = 1;
  keep[times.length - 1] = 1;
  const stack: [number, number][] = [[0, times.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let maxErr = 0;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const t = (times[i] - times[a]) / (times[b] - times[a]);
      const est = values[a] + (values[b] - values[a]) * t;
      const err = Math.abs(values[i] - est);
      if (err > maxErr) {
        maxErr = err;
        idx = i;
      }
    }
    if (maxErr > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  const out: Track = { times: [], values: [] };
  for (let i = 0; i < times.length; i++)
    if (keep[i]) {
      out.times.push(round(times[i], 5));
      out.values.push(values[i]);
    }
  return out;
}

export function bakeSamples(scene: Scene) {
  return Math.min(240, Math.max(60, Math.round(scene.fps * scene.duration)));
}

export type BakeOptions = {
  samples?: number;
  /** 0.5 = smoother & bigger … 3 = smaller files. Default 1. */
  tolerance?: number;
};

export function bake(scene: Scene, opts: BakeOptions = {}): Baked {
  const samples = opts.samples ?? bakeSamples(scene);
  const tk = opts.tolerance ?? 1;
  const frames: Prim[][] = [];
  for (let i = 0; i <= samples; i++) frames.push(scenePrims(scene, i / samples));
  const times = frames.map((_, i) => i / samples);
  const first = frames[0];

  const prims: BakedPrim[] = [];
  first.forEach((p0, idx) => {
    const attrs = NUMERIC[p0.kind].filter((a) => (p0 as Record<string, unknown>)[a] !== undefined);
    const fixed: Record<string, number | string> = {};
    const tracks: Record<string, Track> = {};
    const opacity = frames.map((f) => f[idx].o);
    const everVisible = opacity.some((v) => v > 0.002);
    if (!everVisible) return; // never shows — leave it out of the file

    // While a primitive is invisible its position doesn't matter: hold it still,
    // so invisible stretches cost no keyframes. Samples next to a visible one keep
    // their real value, so nothing slides into view.
    const vis = opacity.map((v) => v > 0.002);
    const need = vis.map((v, i) => v || vis[i - 1] === true || vis[i + 1] === true);

    for (const a of attrs) {
      let vals = frames.map((f) => (f[idx] as unknown as Record<string, number>)[a]);
      if (a !== "o" && need.some((n) => !n)) {
        const firstNeeded = need.indexOf(true);
        let hold = vals[firstNeeded];
        vals = vals.map((v, i) => (need[i] ? (hold = v) : hold));
      }
      const d = precision(a);
      const rounded = vals.map((v) => round(v, d));
      const min = Math.min(...rounded);
      const max = Math.max(...rounded);
      if (max - min <= (a === "o" ? 0.002 : 0.01)) fixed[a] = rounded[0];
      else tracks[a] = simplify(times, rounded, tolFor(a, tk));
    }
    for (const key of ["fill", "stroke"] as const) {
      const v = (p0 as Record<string, unknown>)[key];
      if (typeof v === "string") fixed[key] = v;
    }
    prims.push({ kind: p0.kind, id: p0.id, fixed, tracks });
  });

  return {
    name: scene.name,
    width: scene.width,
    height: scene.height,
    duration: scene.duration,
    fps: scene.fps,
    background: scene.transparent ? null : scene.background,
    radius: scene.radius,
    prims,
  };
}

/* ---------- helpers shared by exporters ---------- */

/** Value of a track at time t (linear). */
export function sample(track: Track, t: number) {
  const { times, values } = track;
  if (t <= times[0]) return values[0];
  for (let i = 1; i < times.length; i++)
    if (t <= times[i]) {
      const k = (t - times[i - 1]) / (times[i] - times[i - 1] || 1);
      return values[i - 1] + (values[i] - values[i - 1]) * k;
    }
  return values[values.length - 1];
}

/** Read an attribute as a track (fixed values become a 2-key track). */
export function trackOf(p: BakedPrim, attr: string, fallback = 0): Track {
  if (p.tracks[attr]) return p.tracks[attr];
  const v = typeof p.fixed[attr] === "number" ? (p.fixed[attr] as number) : fallback;
  return { times: [0, 1], values: [v, v] };
}

export const isAnimated = (p: BakedPrim, attr: string) => !!p.tracks[attr];

/** Union of keyframe times across several attributes. */
export function unionTimes(p: BakedPrim, attrs: string[]) {
  const set = new Set<number>([0, 1]);
  for (const a of attrs) p.tracks[a]?.times.forEach((t) => set.add(t));
  return [...set].sort((a, b) => a - b);
}

/** Rough size of the baked animation, for warnings in the UI. */
export function keyframeCount(b: Baked) {
  return b.prims.reduce((n, p) => n + Object.values(p.tracks).reduce((m, t) => m + t.times.length, 0), 0);
}
