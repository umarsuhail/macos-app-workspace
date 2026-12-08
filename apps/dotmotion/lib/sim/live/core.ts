/**
 * The live runtime shipped inside exported "Live component" files.
 *
 * It runs the same simulation as the editor (engine, shape, prims), advances
 * time itself and adds pointer interaction on top: each shape gets a spring
 * offset that the pointer pushes or pulls, and that settles back home.
 * Pure: no DOM needed except for re-drawing text (see `text`), and the
 * canvas mount in web.ts.
 */
import type { Prim, ShapePoint, ShapeSource, SimParams } from "../../types";
import { decodePoints } from "../grid";
import { sim } from "../prims";
import { rasteriseText } from "../sources";

export type LiveConfig = {
  width: number;
  height: number;
  duration: number;
  fps: number;
  background: string | null;
  radius: number;
  layer: { x: number; y: number; opacity: number };
  params: SimParams;
  /** Shape points, encoded by grid.ts (shape mode). */
  points?: string;
};

export type Interaction = "repel" | "attract" | "none";

export type LiveOptions = {
  /** Replace the text (web only: needs a canvas to draw the letters). */
  text?: string;
  /** Replace the particle colours. */
  colors?: string[];
  /** 1 = as designed, 2 = twice as fast. */
  speed?: number;
  interaction?: Interaction;
  /** How hard the pointer pushes, px/s². */
  strength?: number;
  /** How far the pointer reaches, px. */
  radius?: number;
};

export type Runtime = {
  config: LiveConfig;
  /** Advance time by dt seconds (scaled by speed) and step the interaction. */
  tick(dt: number): void;
  /** The shapes to draw now, in canvas coordinates. */
  prims(): Prim[];
  /** Pointer position in canvas coordinates; null when it leaves. */
  pointer(x: number | null, y: number | null): void;
  /** Back to the start of the loop (a shape gathers again). */
  replay(): void;
  phase(): number;
  update(opts: LiveOptions): void;
};

const SPRING = 60;
const DAMPING = 10;

const DEFAULT_TEXT: Extract<ShapeSource, { kind: "text" }> = { kind: "text", text: "", font: "system-ui", weight: 800, size: 120, letterSpacing: 4, lineHeight: 1.1 };

function centreOf(p: Prim): [number, number] {
  if (p.kind === "circle") return [p.cx, p.cy];
  if (p.kind === "rect") return [p.x + p.w / 2, p.y + p.h / 2];
  return [(p.x1 + p.x2) / 2, (p.y1 + p.y2) / 2];
}

function moved(p: Prim, dx: number, dy: number, o: number): Prim {
  if (p.kind === "circle") return { ...p, cx: p.cx + dx, cy: p.cy + dy, o: p.o * o };
  if (p.kind === "rect") return { ...p, x: p.x + dx, y: p.y + dy, o: p.o * o };
  return { ...p, x1: p.x1 + dx, y1: p.y1 + dy, x2: p.x2 + dx, y2: p.y2 + dy, o: p.o * o };
}

export function createRuntime(config: LiveConfig, initial: LiveOptions): Runtime {
  let opts: LiveOptions = { ...initial };
  let params = config.params;
  let points: ShapePoint[] = config.points ? decodePoints(config.points) : [];
  let time = 0;
  let pointerAt: [number, number] | null = null;
  let base: Prim[] = [];
  let shown: Prim[] = [];
  let ox = new Float32Array(0);
  let oy = new Float32Array(0);
  let vx = new Float32Array(0);
  let vy = new Float32Array(0);

  const scene = { width: config.width, height: config.height, duration: config.duration, fps: config.fps };
  const { x: lx, y: ly, opacity } = config.layer;

  function rebuild() {
    params = { ...config.params, ...(opts.colors?.length ? { colors: opts.colors } : null) };
    if (opts.colors?.length && params.colorMode === "source") params.colorMode = "palette";
    points = config.points ? decodePoints(config.points) : [];
    if (opts.text !== undefined && params.mode === "shape" && typeof document !== "undefined") {
      const source = { ...(params.source.kind === "text" ? params.source : DEFAULT_TEXT), text: opts.text };
      params.source = source;
      points = rasteriseText(source, params.density);
    }
  }
  rebuild();

  const phase = () => (((time / config.duration) % 1) + 1) % 1;

  function sample() {
    const p = phase();
    base = sim(params, { W: config.width, H: config.height, cx: config.width / 2, cy: config.height / 2, p, id: (s) => `p.${s}`, scene }, () => points);
    if (ox.length !== base.length) {
      ox = new Float32Array(base.length);
      oy = new Float32Array(base.length);
      vx = new Float32Array(base.length);
      vy = new Float32Array(base.length);
    }
  }

  function tick(dt: number) {
    time += dt * (opts.speed ?? 1);
    sample();
    const mode = opts.interaction ?? "none";
    const reach = opts.radius ?? 90;
    const strength = opts.strength ?? 2400;
    const step = Math.min(dt, 1 / 30);
    shown = new Array(base.length);
    for (let k = 0; k < base.length; k++) {
      const b = base[k];
      let ax = -SPRING * ox[k];
      let ay = -SPRING * oy[k];
      if (pointerAt && mode !== "none" && step > 0) {
        const [cx, cy] = centreOf(b);
        const dx = cx + lx + ox[k] - pointerAt[0];
        const dy = cy + ly + oy[k] - pointerAt[1];
        const d = Math.hypot(dx, dy);
        if (d < reach && d > 1e-6) {
          const f = (strength * (1 - d / reach) ** 2) / d;
          const sign = mode === "repel" ? 1 : -1;
          ax += sign * dx * f;
          ay += sign * dy * f;
        }
      }
      if (step > 0) {
        vx[k] = (vx[k] + ax * step) * Math.exp(-DAMPING * step);
        vy[k] = (vy[k] + ay * step) * Math.exp(-DAMPING * step);
        ox[k] += vx[k] * step;
        oy[k] += vy[k] * step;
      }
      shown[k] = moved(b, lx + ox[k], ly + oy[k], opacity);
    }
  }

  return {
    config,
    tick,
    prims: () => shown,
    pointer(x, y) {
      pointerAt = x === null || y === null ? null : [x, y];
    },
    replay() {
      time = 0;
      ox.fill(0);
      oy.fill(0);
      vx.fill(0);
      vy.fill(0);
    },
    phase,
    update(next) {
      const reshape = next.text !== opts.text || JSON.stringify(next.colors) !== JSON.stringify(opts.colors);
      opts = { ...opts, ...next };
      if (reshape) rebuild();
    },
  };
}
