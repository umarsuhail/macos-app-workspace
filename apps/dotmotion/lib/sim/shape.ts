/**
 * Shape mode: particles gather into the points of a text or logo, hold the
 * shape, then dissolve. Over one loop (phases 0–1):
 *
 *   full          gather [0, g] → hold → dissolve → empty at p = 1 (and at p = 0)
 *   gatherOnly    gather [0, g] → hold → fades out over the last 10%
 *   dissolveOnly  formed at p = 0 → hold → dissolve → fades back in, formed, by p = 1
 *
 * Gathering follows an eased path from a scatter point to the target, so the
 * shape always forms exactly. Dissolving is simulated with the same forces as
 * stream / burst particles.
 */
import { clamp, easings, hexToRgb, lerp, smoothstep, TAU } from "../math";
import type { ShapePoint, SimParams } from "../types";
import { allocFrames, DT, pickColor, rand, sampleCount, sizeOverLife, step, type Body, type SimFrames, type SimScene } from "./engine";
import { thinPoints } from "./grid";
import { SHAPE_CAP } from "./params";

const hex2 = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");

function gradientColor(colors: string[], u: number) {
  if (colors.length < 2) return colors[0] ?? "#ffffff";
  const pos = clamp(u) * (colors.length - 1);
  const k = Math.min(colors.length - 2, Math.floor(pos));
  const a = hexToRgb(colors[k]);
  const b = hexToRgb(colors[k + 1]);
  const t = pos - k;
  return `#${hex2(lerp(a[0], b[0], t))}${hex2(lerp(a[1], b[1], t))}${hex2(lerp(a[2], b[2], t))}`;
}

/** 0–1 order in which particles move, from the stagger setting. */
function staggerOf(q: SimParams, pts: ShapePoint[]) {
  if (q.stagger === "random") return pts.map((_, i) => rand(q.seed, i, 0, 31));
  const raw =
    q.stagger === "radial"
      ? pts.map((p) => Math.hypot(p.x, p.y))
      : pts.map((p) => p.x * Math.cos((q.sweepAngle * Math.PI) / 180) + p.y * Math.sin((q.sweepAngle * Math.PI) / 180));
  const lo = Math.min(...raw);
  const span = Math.max(...raw) - lo || 1;
  return raw.map((v) => (v - lo) / span);
}

function scatterPoint(q: SimParams, i: number, tx: number, ty: number, sc: SimScene) {
  const r = (k: number) => rand(q.seed, i, 1, k);
  const { width: W, height: H } = sc;
  switch (q.scatter) {
    case "center": {
      const a = r(1) * TAU;
      const d = r(2) * 20;
      return { x: W / 2 + Math.cos(a) * d, y: H / 2 + Math.sin(a) * d };
    }
    case "edges": {
      const m = 20;
      const dists = [tx, W - tx, ty, H - ty];
      const side = dists.indexOf(Math.min(...dists));
      const jitter = (r(1) - 0.5) * 80;
      if (side === 0) return { x: -m - r(2) * 60, y: ty + jitter };
      if (side === 1) return { x: W + m + r(2) * 60, y: ty + jitter };
      if (side === 2) return { x: tx + jitter, y: -m - r(2) * 60 };
      return { x: tx + jitter, y: H + m + r(2) * 60 };
    }
    case "rain":
      return { x: tx + (r(1) - 0.5) * 20, y: -20 - r(2) * H * 0.6 };
    case "vortex": {
      const a = Math.atan2(ty - H / 2, tx - W / 2) + TAU * 0.75;
      const d = 0.6 * Math.max(W, H);
      return { x: W / 2 + Math.cos(a) * d, y: H / 2 + Math.sin(a) * d };
    }
    default:
      return { x: r(1) * W, y: r(2) * H };
  }
}

/** Forces that carry a particle away while dissolving. */
function dissolveForces(q: SimParams): SimParams {
  switch (q.dissolveForce) {
    case "wind":
      return { ...q, wind: 220 + q.wind, gravity: q.gravity, turbulence: Math.max(30, q.turbulence * 0.5), swirl: 0 };
    case "gravity":
      return { ...q, gravity: 320 + q.gravity, wind: q.wind, turbulence: Math.max(20, q.turbulence * 0.3), swirl: 0 };
    case "explode":
      return { ...q, drag: Math.max(0.8, q.drag), swirl: 0 };
    default:
      return { ...q, turbulence: Math.max(120, q.turbulence * 2.5), swirl: 0 };
  }
}

export function simulateShape(q: SimParams, sc: SimScene, allPoints: ShapePoint[]): SimFrames {
  const pts = thinPoints(allPoints, SHAPE_CAP).points;
  const n = pts.length;
  const F = sampleCount(sc) + 1;
  const D = sc.duration;
  const cx = sc.width / 2;
  const cy = sc.height / 2;

  const minX = Math.min(...pts.map((p) => p.x));
  const spanX = Math.max(...pts.map((p) => p.x)) - minX || 1;
  const colors = pts.map((p, i) =>
    q.colorMode === "source" ? p.color : q.colorMode === "gradient" ? gradientColor(q.colors, (p.x - minX) / spanX) : pickColor(q, i)
  );
  const out = allocFrames(n, F, colors);
  if (!n) return out;

  const g = q.gather;
  const order = staggerOf(q, pts);
  const ease = q.overshoot ? easings.back : easings.easeInOut;
  const force = dissolveForces(q);

  // Where each mode's phases start and end
  const mode = q.shapeMode;
  const gatherEnd = mode === "dissolveOnly" ? 0 : g;
  const holdEnd = mode === "gatherOnly" ? 1 : mode === "dissolveOnly" ? Math.min(g + q.hold, 0.6) : g + q.hold;
  const dissolveEnd = mode === "dissolveOnly" ? 0.88 : 1;
  const dSpan = Math.max(0.02, dissolveEnd - holdEnd);

  for (let i = 0; i < n; i++) {
    const r = (k: number) => rand(q.seed, i, 2, k);
    const tx = cx + pts[i].x;
    const ty = cy + pts[i].y;
    const s = scatterPoint(q, i, tx, ty, sc);
    const baseO = lerp(q.opacityMin, q.opacityMax, r(1));
    const size = lerp(q.sizeMin, q.sizeMax, Math.pow(r(2), 1.6));
    const rot0 = r(3) * 360;
    const spinRate = q.spin * (0.5 + r(4)) * (r(5) < 0.5 ? -1 : 1);
    const ph = r(6) * TAU;
    const flipRate = 0.6 + r(7) * 1.2;
    const wobble = (0.3 + 0.7 * r(8)) * Math.min(60, 10 + q.turbulence * 0.4);

    const delay = order[i] * 0.4 * gatherEnd;
    const leave = holdEnd + order[i] * 0.4 * dSpan;
    const gone = Math.min(dissolveEnd - 0.01, leave + 0.55 * dSpan);

    // dissolve body, integrated in fixed steps from the moment it leaves
    let body: Body | null = null;
    let simT = 0;

    for (let f = 0; f < F; f++) {
      const p = f / (F - 1);
      const t = p * D;
      const k = f * n + i;
      let x = tx;
      let y = ty;
      let o = baseO;
      let lifeU = 0.5;
      let formed = 1;

      if (p < gatherEnd) {
        // gather
        const u = clamp((p - delay) / Math.max(1e-6, gatherEnd - delay));
        const e = ease(u);
        if (q.scatter === "vortex") {
          const a0 = Math.atan2(s.y - cy, s.x - cx);
          const aT = Math.atan2(ty - cy, tx - cx);
          const a1 = a0 + ((((aT - a0) % TAU) + TAU) % TAU); // turn forwards
          const r0 = Math.hypot(s.x - cx, s.y - cy);
          const rT = Math.hypot(tx - cx, ty - cy);
          x = cx + Math.cos(lerp(a0, a1, e)) * lerp(r0, rT, e);
          y = cy + Math.sin(lerp(a0, a1, e)) * lerp(r0, rT, e);
        } else {
          x = lerp(s.x, tx, e);
          y = lerp(s.y, ty, e);
        }
        x += wobble * (1 - u) * Math.sin(TAU * 1.5 * u + ph);
        y += wobble * (1 - u) * Math.cos(TAU * 1.5 * u + ph);
        o = baseO * smoothstep(0, 0.3, u);
        lifeU = u / 3;
        formed = u;
      } else if (p < holdEnd || p >= dissolveEnd) {
        // hold (and, for dissolveOnly, re-forming at the end of the loop)
        const inHold = smoothstep(gatherEnd, gatherEnd + 0.05, p) * (1 - smoothstep(holdEnd - 0.05, holdEnd, p));
        const amp = q.shimmer * 1.5 * (mode === "gatherOnly" || mode === "dissolveOnly" ? 1 : inHold);
        x = tx + amp * Math.sin(TAU * 2 * p + ph);
        y = ty + amp * Math.cos(TAU * 3 * p + ph);
        o = baseO * (1 - q.shimmer * 0.3 * (0.5 + 0.5 * Math.sin(TAU * 4 * p + ph)));
        if (mode === "gatherOnly") o *= 1 - smoothstep(0.9, 1, p);
        if (mode === "dissolveOnly" && p >= dissolveEnd) o *= smoothstep(dissolveEnd, 1, p);
        lifeU = 0.5;
      } else {
        // dissolve
        if (p < leave) {
          x = tx;
          y = ty;
          o = baseO;
          lifeU = 0.66;
        } else {
          const tLeave = leave * D;
          if (!body) {
            const out0 = q.dissolveForce === "explode" ? 160 + r(9) * 180 : 10 + r(9) * 30;
            const a = q.dissolveForce === "explode" ? Math.atan2(ty - cy, tx - cx) + (r(10) - 0.5) * 0.6 : r(10) * TAU;
            body = { x: tx, y: ty, vx: Math.cos(a) * out0, vy: Math.sin(a) * out0, rot: rot0, spinRate };
            simT = tLeave;
          }
          while (simT + DT <= t + 1e-9) {
            step(body, force, simT, D, DT, cx, cy);
            simT += DT;
          }
          const extra = t - simT;
          x = body.x + body.vx * extra;
          y = body.y + body.vy * extra;
          const v = clamp((p - leave) / Math.max(1e-6, gone - leave));
          o = baseO * (1 - smoothstep(0, 1, v));
          lifeU = 0.66 + 0.34 * v;
          formed = 1 - v;
        }
      }
      if (p >= 1 && mode === "full") o = 0;

      out.x[k] = x;
      out.y[k] = y;
      out.o[k] = Math.max(0, o);
      out.size[k] = size * sizeOverLife(q.sizeOverLife, lifeU);
      out.rot[k] = rot0 + spinRate * t * (1 - formed);
      out.flip[k] = 1 - (1 - Math.abs(Math.cos(TAU * flipRate * t))) * (1 - formed);
    }
  }

  // velocities from neighbouring frames (used to point streaks)
  const fdt = D / (F - 1);
  for (let f = 0; f < F; f++) {
    const a = Math.max(0, f - 1);
    const b = Math.min(F - 1, f + 1);
    for (let i = 0; i < n; i++) {
      out.vx[f * n + i] = (out.x[b * n + i] - out.x[a * n + i]) / ((b - a) * fdt);
      out.vy[f * n + i] = (out.y[b * n + i] - out.y[a * n + i]) / ((b - a) * fdt);
    }
  }
  return out;
}
