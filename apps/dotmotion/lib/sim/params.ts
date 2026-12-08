import type { SimParams } from "../types";

/** Most particles a shape (text / logo) may have. */
export const SHAPE_CAP = 3000;
/** Most particles a stream or burst may have. */
export const EMIT_CAP = 1500;

export function defaultSimParams(): SimParams {
  return {
    mode: "shape",
    seed: 11,

    look: "dot",
    sizeMin: 2.2,
    sizeMax: 3.4,
    sizeOverLife: "none",
    opacityMin: 0.7,
    opacityMax: 1,
    fadeIn: 0.15,
    fadeOut: 0.3,
    colors: ["#ffffff"],
    colorMode: "palette",
    glow: false,

    count: 300,
    emitter: "area",
    ex: 0,
    ey: 0,
    ew: 200,
    eAngle: 0,
    lifeMin: 1.5,
    lifeMax: 3,
    bursts: [0],
    speedMin: 20,
    speedMax: 60,
    direction: -90,
    spread: 360,

    gravity: 0,
    wind: 0,
    gust: 0,
    drag: 0.4,
    turbulence: 40,
    turbulenceScale: 120,
    swirl: 0,
    spin: 0,

    source: { kind: "text", text: "HELLO", font: "system-ui", weight: 800, size: 120, letterSpacing: 4, lineHeight: 1.1 },
    density: 6,
    gather: 0.35,
    hold: 0.3,
    dissolve: 0.35,
    shapeMode: "full",
    stagger: "random",
    sweepAngle: 0,
    scatter: "random",
    overshoot: false,
    shimmer: 0.3,
    dissolveForce: "turbulence",
  };
}

/** Applies the particle caps and keeps gather + hold + dissolve = 1. */
export function clampSimParams(q: SimParams): SimParams {
  const cap = q.mode === "shape" ? SHAPE_CAP : EMIT_CAP;
  const g = Math.max(0, q.gather);
  const h = Math.max(0, q.hold);
  const d = Math.max(0, q.dissolve);
  const total = g + h + d;
  const count = Math.max(1, Math.min(cap, Math.round(q.count)));
  if (total <= 0) return { ...q, count, gather: 1 / 3, hold: 1 / 3, dissolve: 1 / 3 };
  return { ...q, count, gather: g / total, hold: h / total, dissolve: d / total };
}
