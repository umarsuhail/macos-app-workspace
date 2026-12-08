/* ------------------------------------------------------------------ */
/* Primitives — what every layer boils down to, at any moment in time. */
/* Colors are fixed per primitive; everything numeric can animate.     */
/* ------------------------------------------------------------------ */

export type CirclePrim = {
  kind: "circle";
  id: string;
  cx: number;
  cy: number;
  r: number;
  fill?: string;
  stroke?: string;
  sw?: number;
  o: number;
};

export type RectPrim = {
  kind: "rect";
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rx: number;
  fill?: string;
  stroke?: string;
  sw?: number;
  o: number;
  /** Rotation in degrees around the rect's center. */
  rot: number;
};

export type LinePrim = {
  kind: "line";
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke: string;
  sw: number;
  o: number;
};

export type Prim = CirclePrim | RectPrim | LinePrim;

/* ---------- Layers ---------- */

export type ParticlesParams = {
  count: number;
  seed: number;
  sizeMin: number;
  sizeMax: number;
  colors: string[];
  opacityMin: number;
  opacityMax: number;
  motion: "drift" | "rise" | "fall" | "orbit" | "twinkle";
  /** Whole laps per loop (keeps the animation seamless). */
  speed: number;
  /** How far particles wander in drift mode, px. */
  spread: number;
  shape: "circle" | "square";
  links: boolean;
  linkDistance: number;
  linkColor: string;
  linkOpacity: number;
  linkWidth: number;
};

export type DotTextParams = {
  text: string;
  /** Dot radius, px. */
  dotSize: number;
  /** Distance between dot centers, px. */
  pitch: number;
  color: string;
  showOff: boolean;
  offColor: string;
  effect: "static" | "type" | "scan" | "wave" | "blink" | "glitch" | "pulse";
  seed: number;
};

export type DotRingParams = {
  dots: number;
  radius: number;
  dotSize: number;
  color: string;
  showTrack: boolean;
  trackColor: string;
  mode: "fill" | "spin" | "loader" | "countdown";
  /** Fill target, 0–1. */
  value: number;
  /** Spin tail length in dots. */
  tail: number;
};

export type RippleParams = {
  rings: number;
  maxRadius: number;
  strokeWidth: number;
  color: string;
  centerDot: boolean;
  centerSize: number;
};

export type BarsParams = {
  count: number;
  barWidth: number;
  gap: number;
  minHeight: number;
  maxHeight: number;
  color: string;
  style: "bars" | "dots";
  seed: number;
};

export type DotGridParams = {
  cols: number;
  rows: number;
  spacing: number;
  dotSize: number;
  color: string;
  effect: "wave" | "ripple" | "diagonal" | "noise" | "breathe";
  /** 0–1: how much the dots change size. */
  amount: number;
  seed: number;
};

export type ShapeState = { x: number; y: number; scale: number; rotate: number; opacity: number };

export type ShapeParams = {
  kind: "circle" | "ring" | "rect" | "line";
  width: number;
  height: number;
  radius: number;
  color: string;
  strokeWidth: number;
  from: ShapeState;
  to: ShapeState;
  easing: "linear" | "easeInOut" | "easeOut" | "easeIn" | "back";
  mode: "yoyo" | "loop";
};

/* ---------- Simulation layer ---------- */

export type SimMode = "shape" | "stream" | "burst";
export type SimLook = "dot" | "square" | "confetti" | "petal" | "sparkle" | "streak";

export type ShapeSource =
  | { kind: "text"; text: string; font: string; weight: number; size: number; letterSpacing: number; lineHeight: number }
  /** `data` is the sampled dots, encoded by lib/sim/grid.ts — never the image itself. */
  | { kind: "logo"; name: string; size: number; ignoreBackground: boolean; data: string };

/** A target point of a shape, px relative to the layer centre. */
export type ShapePoint = { x: number; y: number; color: string };

export type SimParams = {
  mode: SimMode;
  seed: number;
  /** Id of the preset this layer was made from, so Reset can go back to it. */
  preset?: string;

  look: SimLook;
  sizeMin: number;
  sizeMax: number;
  sizeOverLife: "none" | "grow" | "shrink" | "pulse";
  opacityMin: number;
  opacityMax: number;
  /** Fractions of a particle's life spent fading in / out. */
  fadeIn: number;
  fadeOut: number;
  colors: string[];
  colorMode: "palette" | "source" | "gradient";
  glow: boolean;

  /** Stream / burst: pool size. */
  count: number;
  emitter: "point" | "line" | "area" | "ring";
  /** Emitter offset from the canvas centre, px. */
  ex: number;
  ey: number;
  /** Line length or ring radius, px. */
  ew: number;
  /** Line angle, degrees. */
  eAngle: number;
  /** Seconds. */
  lifeMin: number;
  lifeMax: number;
  /** Burst times as phases 0–1. */
  bursts: number[];
  /** px/s. */
  speedMin: number;
  speedMax: number;
  /** Degrees; 0 = right, 90 = down. */
  direction: number;
  spread: number;

  /** px/s². */
  gravity: number;
  wind: number;
  /** 0–1: how much the wind gusts. */
  gust: number;
  /** 1/s. */
  drag: number;
  /** px/s². */
  turbulence: number;
  /** px. */
  turbulenceScale: number;
  /** rad/s around the emitter. */
  swirl: number;
  /** deg/s. */
  spin: number;

  source: ShapeSource;
  /** Distance between sampled dots, px. */
  density: number;
  gather: number;
  hold: number;
  dissolve: number;
  shapeMode: "full" | "gatherOnly" | "dissolveOnly";
  stagger: "random" | "radial" | "sweep";
  sweepAngle: number;
  scatter: "random" | "center" | "edges" | "rain" | "vortex";
  overshoot: boolean;
  /** 0–1. */
  shimmer: number;
  dissolveForce: "wind" | "explode" | "turbulence" | "gravity";
};

type Base = {
  id: string;
  name: string;
  visible: boolean;
  /** Offset from the canvas center, px. */
  x: number;
  y: number;
  opacity: number;
};

export type Layer =
  | (Base & { type: "particles"; params: ParticlesParams })
  | (Base & { type: "dotText"; params: DotTextParams })
  | (Base & { type: "dotRing"; params: DotRingParams })
  | (Base & { type: "ripple"; params: RippleParams })
  | (Base & { type: "bars"; params: BarsParams })
  | (Base & { type: "dotGrid"; params: DotGridParams })
  | (Base & { type: "shape"; params: ShapeParams })
  | (Base & { type: "sim"; params: SimParams });

export type LayerType = Layer["type"];

export type Scene = {
  name: string;
  width: number;
  height: number;
  /** Loop length, seconds. */
  duration: number;
  /** Frames per second for GIF, video and Lottie. */
  fps: number;
  background: string;
  transparent: boolean;
  /** Corner radius of the widget card. */
  radius: number;
  layers: Layer[];
};

/* ---------- Baked (keyframed) form used by every exporter ---------- */

export type Track = { times: number[]; values: number[] };

export type BakedPrim = {
  kind: Prim["kind"];
  id: string;
  /** Values that never change, plus colors. */
  fixed: Record<string, number | string>;
  /** Animated numeric attributes; times run 0 → 1 over the loop. */
  tracks: Record<string, Track>;
};

export type Baked = {
  name: string;
  width: number;
  height: number;
  duration: number;
  fps: number;
  background: string | null;
  radius: number;
  prims: BakedPrim[];
};
