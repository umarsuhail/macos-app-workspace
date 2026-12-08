/**
 * Baked animation → Lottie JSON (Bodymovin 5.x). Each primitive becomes a
 * shape layer; position, size, opacity and rotation are keyframed linearly.
 * Plays with lottie-web, lottie-react-native, Android and iOS Lottie.
 */
import { round, sample, trackOf, unionTimes } from "../bake";
import { hexToRgb } from "../math";
import type { Baked, BakedPrim } from "../types";

type Prop = { a: 0; k: number | number[] } | { a: 1; k: object[] };

const LIN_IN = (n: number) => ({ x: Array(n).fill(1), y: Array(n).fill(1) });
const LIN_OUT = (n: number) => ({ x: Array(n).fill(0), y: Array(n).fill(0) });

/** Build a (possibly multi-dimensional) property from per-time values. */
function prop(times: number[], valueAt: (t: number) => number[], frames: number): Prop {
  const vals = times.map(valueAt);
  const same = vals.every((v) => v.every((x, i) => Math.abs(x - vals[0][i]) < 1e-3));
  const k0 = vals[0].length === 1 ? vals[0][0] : vals[0];
  if (same || times.length < 2) return { a: 0, k: k0 };
  const n = vals[0].length;
  return {
    a: 1,
    k: times.map((t, i) =>
      i < times.length - 1
        ? { t: round(t * frames, 3), s: vals[i], i: LIN_IN(n), o: LIN_OUT(n) }
        : { t: round(t * frames, 3), s: vals[i] }
    ),
  };
}

const color = (hex: string) => [...hexToRgb(hex).map((c) => round(c / 255, 4)), 1];

function layerFor(p: BakedPrim, ind: number, frames: number) {
  const tr = (a: string, fb = 0) => trackOf(p, a, fb);
  const opacityTimes = unionTimes(p, ["o"]);
  const ks: Record<string, unknown> = {
    o: prop(opacityTimes, (t) => [round(sample(tr("o", 1), t) * 100, 2)], frames),
    r: { a: 0, k: 0 },
    p: { a: 0, k: [0, 0, 0] },
    a: { a: 0, k: [0, 0, 0] },
    s: { a: 0, k: [100, 100, 100] },
  };
  const items: object[] = [];
  const paint: object[] = [];
  const swTimes = unionTimes(p, ["sw"]);

  if (p.fixed.fill) paint.push({ ty: "fl", c: { a: 0, k: color(p.fixed.fill as string) }, o: { a: 0, k: 100 }, r: 1, nm: "Fill" });
  if (p.fixed.stroke)
    paint.push({
      ty: "st",
      c: { a: 0, k: color(p.fixed.stroke as string) },
      o: { a: 0, k: 100 },
      w: prop(swTimes, (t) => [round(sample(tr("sw", 1), t), 2)], frames),
      lc: 2,
      lj: 2,
      nm: "Stroke",
    });

  if (p.kind === "circle") {
    const times = unionTimes(p, ["cx", "cy"]);
    ks.p = prop(times, (t) => [round(sample(tr("cx"), t), 2), round(sample(tr("cy"), t), 2), 0], frames);
    const rt = unionTimes(p, ["r"]);
    items.push({ ty: "el", p: { a: 0, k: [0, 0] }, s: prop(rt, (t) => [round(sample(tr("r"), t) * 2, 2), round(sample(tr("r"), t) * 2, 2)], frames), nm: "Ellipse" });
  } else if (p.kind === "rect") {
    const times = unionTimes(p, ["x", "y", "w", "h"]);
    ks.p = prop(
      times,
      (t) => [round(sample(tr("x"), t) + sample(tr("w"), t) / 2, 2), round(sample(tr("y"), t) + sample(tr("h"), t) / 2, 2), 0],
      frames
    );
    ks.r = prop(unionTimes(p, ["rot"]), (t) => [round(sample(tr("rot"), t), 2)], frames);
    items.push({
      ty: "rc",
      p: { a: 0, k: [0, 0] },
      s: prop(unionTimes(p, ["w", "h"]), (t) => [round(sample(tr("w"), t), 2), round(sample(tr("h"), t), 2)], frames),
      r: prop(unionTimes(p, ["rx"]), (t) => [round(sample(tr("rx"), t), 2)], frames),
      nm: "Rect",
    });
  } else {
    const times = unionTimes(p, ["x1", "y1", "x2", "y2"]);
    const shapeAt = (t: number) => ({
      i: [[0, 0], [0, 0]],
      o: [[0, 0], [0, 0]],
      v: [
        [round(sample(tr("x1"), t), 2), round(sample(tr("y1"), t), 2)],
        [round(sample(tr("x2"), t), 2), round(sample(tr("y2"), t), 2)],
      ],
      c: false,
    });
    const animated = times.length > 2 || ["x1", "y1", "x2", "y2"].some((a) => p.tracks[a]);
    items.push({
      ty: "sh",
      nm: "Line",
      ks: animated
        ? {
            a: 1,
            k: times.map((t, i) =>
              i < times.length - 1
                ? { t: round(t * frames, 3), s: [shapeAt(t)], i: LIN_IN(1), o: LIN_OUT(1) }
                : { t: round(t * frames, 3), s: [shapeAt(t)] }
            ),
          }
        : { a: 0, k: shapeAt(0) },
    });
  }

  return {
    ddd: 0,
    ind,
    ty: 4,
    nm: p.id,
    sr: 1,
    ks,
    ao: 0,
    shapes: [
      {
        ty: "gr",
        nm: "Group",
        it: [
          ...items,
          ...paint,
          { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 } },
        ],
      },
    ],
    ip: 0,
    op: frames,
    st: 0,
    bm: 0,
  };
}

export function toLottie(b: Baked) {
  const frames = Math.max(1, Math.round(b.duration * b.fps));
  // Lottie draws the first layer on top, so reverse the paint order
  const layers: object[] = b.prims.map((p, i) => layerFor(p, b.prims.length - i, frames)).reverse();
  if (b.background) {
    layers.push({
      ddd: 0,
      ind: b.prims.length + 1,
      ty: 4,
      nm: "Background",
      sr: 1,
      ks: { o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 0, k: [b.width / 2, b.height / 2, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] } },
      ao: 0,
      shapes: [
        {
          ty: "gr",
          nm: "Card",
          it: [
            { ty: "rc", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [b.width, b.height] }, r: { a: 0, k: b.radius }, nm: "Rect" },
            { ty: "fl", c: { a: 0, k: color(b.background) }, o: { a: 0, k: 100 }, r: 1, nm: "Fill" },
            { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 } },
          ],
        },
      ],
      ip: 0,
      op: frames,
      st: 0,
      bm: 0,
    });
  }
  return {
    v: "5.12.0",
    fr: b.fps,
    ip: 0,
    op: frames,
    w: b.width,
    h: b.height,
    nm: b.name,
    ddd: 0,
    assets: [],
    layers,
    markers: [],
    meta: { g: "Dotmotion" },
  };
}

export function lottieUsage(name: string, file: string) {
  return {
    web: `// npm i lottie-react
"use client";
import Lottie from "lottie-react";
import animation from "./${file}";

export function ${name}() {
  return <Lottie animationData={animation} loop />;
}`,
    native: `// npx expo install lottie-react-native
import LottieView from "lottie-react-native";

export function ${name}() {
  return <LottieView source={require("./${file}")} autoPlay loop style={{ width: 200, height: 200 }} />;
}`,
  };
}
