/**
 * The Simulation layer's generator: reads the simulated frames at phase c.p
 * (interpolating between neighbours) and draws each particle with circles,
 * rects or lines. Every particle is returned at every phase — invisible ones
 * at o = 0 — so ids and counts never change.
 */
import type { Ctx } from "../generators";
import type { Prim, ShapePoint, ShapeSource, SimParams } from "../types";
import { getFrames } from "./engine";
import { decodePoints } from "./grid";
import { textPointsFor } from "./sources";

export type PointsFor = (q: SimParams) => ShapePoint[] | null;

const logoCache = new WeakMap<ShapeSource, ShapePoint[]>();

/** Logos come from their stored dots (decoded once); text is drawn on a canvas. */
export const defaultPointsFor: PointsFor = (q) => {
  if (q.source.kind === "logo") {
    let pts = logoCache.get(q.source);
    if (!pts) logoCache.set(q.source, (pts = decodePoints(q.source.data)));
    return pts;
  }
  return textPointsFor(q);
};

export function sim(q: SimParams, c: Ctx, pointsFor: PointsFor = defaultPointsFor): Prim[] {
  const points = q.mode === "shape" ? (pointsFor(q) ?? []) : undefined;
  const fr = getFrames(q, c.scene, points);
  const { n } = fr;
  if (!n) return [];

  const fp = c.p * (fr.frames - 1);
  const f0 = Math.min(fr.frames - 1, Math.floor(fp));
  const f1 = Math.min(fr.frames - 1, f0 + 1);
  const t = fp - f0;
  const at = (a: Float32Array, i: number) => a[f0 * n + i] + (a[f1 * n + i] - a[f0 * n + i]) * t;

  const prims: Prim[] = [];
  for (let i = 0; i < n; i++) {
    const x = at(fr.x, i);
    const y = at(fr.y, i);
    const size = Math.max(0.01, at(fr.size, i));
    const o = Math.max(0, at(fr.o, i));
    const rot = at(fr.rot, i);
    const color = fr.color[i];

    if (q.glow) prims.push({ kind: "circle", id: c.id(`${i}g`), cx: x, cy: y, r: size * 1.6, fill: color, o: o * 0.25 });

    switch (q.look) {
      case "dot":
        prims.push({ kind: "circle", id: c.id(i), cx: x, cy: y, r: size / 2, fill: color, o });
        break;
      case "square":
        prims.push({ kind: "rect", id: c.id(i), x: x - size / 2, y: y - size / 2, w: size, h: size, rx: 0, fill: color, o, rot });
        break;
      case "confetti": {
        const w = size * Math.max(0.05, at(fr.flip, i));
        const h = size * 0.6;
        prims.push({ kind: "rect", id: c.id(i), x: x - w / 2, y: y - h / 2, w, h, rx: Math.min(1, h / 2), fill: color, o, rot });
        break;
      }
      case "petal": {
        const h = size * 0.6;
        prims.push({ kind: "rect", id: c.id(i), x: x - size / 2, y: y - h / 2, w: size, h, rx: h / 2, fill: color, o, rot });
        break;
      }
      case "sparkle": {
        const len = (size * (0.5 + 0.5 * Math.min(1, o))) / 2;
        const sw = Math.max(0.6, size * 0.18);
        const a = (rot * Math.PI) / 180;
        for (const [suffix, ang] of [["a", a], ["b", a + Math.PI / 2]] as const) {
          const dx = Math.cos(ang) * len;
          const dy = Math.sin(ang) * len;
          prims.push({ kind: "line", id: c.id(`${i}${suffix}`), x1: x - dx, y1: y - dy, x2: x + dx, y2: y + dy, stroke: color, sw, o });
        }
        break;
      }
      case "streak": {
        const vx = at(fr.vx, i);
        const vy = at(fr.vy, i);
        const ang = Math.atan2(vy, vx);
        const len = 4 * size;
        prims.push({
          kind: "line",
          id: c.id(i),
          x1: x,
          y1: y,
          x2: x - Math.cos(ang) * len,
          y2: y - Math.sin(ang) * len,
          stroke: color,
          sw: Math.max(0.5, size * 0.4),
          o,
        });
        break;
      }
    }
  }
  return prims;
}
