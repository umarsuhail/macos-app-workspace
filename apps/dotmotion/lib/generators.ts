/**
 * Generators turn a layer into primitives at a moment in time.
 * Every generator is a pure function of phase p (0 → 1 over the loop) and
 * returns the SAME primitives (same ids, same count) at every phase, so an
 * animation can be sampled into keyframes and exported anywhere.
 * Every motion uses whole-number frequencies, so frame 1 matches frame 0
 * and the loop is seamless.
 */
import { GLYPH_H, GLYPH_W, glyph } from "./font5x7";
import { sim } from "./sim/prims";
import { clamp, easings, frac, hash, lerp, rng, smoothstep, TAU } from "./math";
import type {
  BarsParams,
  DotGridParams,
  DotRingParams,
  DotTextParams,
  Layer,
  ParticlesParams,
  Prim,
  RippleParams,
  Scene,
  ShapeParams,
} from "./types";

export type Ctx = {
  W: number;
  H: number;
  cx: number;
  cy: number;
  p: number;
  id: (s: string | number) => string;
  /** Size and timing, for layers that simulate over the whole loop. */
  scene: Pick<Scene, "width" | "height" | "duration" | "fps">;
};

/* ---------- Particles ---------- */

type Particle = {
  x: number;
  y: number;
  u: number;
  size: number;
  color: string;
  o: number;
  ph1: number;
  ph2: number;
  f1: number;
  f2: number;
  laps: number;
  amp: number;
  dir: number;
};

const particleCache = new WeakMap<object, { key: string; list: Particle[]; pairs: [number, number][] }>();

function makeParticles(q: ParticlesParams, W: number, H: number): Particle[] {
  const r = rng(q.seed * 7919 + 17);
  const list: Particle[] = [];
  for (let i = 0; i < q.count; i++) {
    list.push({
      x: r() * W,
      y: r() * H,
      u: r(),
      size: lerp(q.sizeMin, q.sizeMax, Math.pow(r(), 1.6)),
      color: q.colors[Math.floor(r() * q.colors.length)] ?? "#ffffff",
      o: lerp(q.opacityMin, q.opacityMax, r()),
      ph1: r() * TAU,
      ph2: r() * TAU,
      f1: 1 + Math.floor(r() * 2),
      f2: 1 + Math.floor(r() * 2),
      laps: 1 + Math.floor(r() * Math.max(1, q.speed)),
      amp: q.spread * (0.4 + 0.6 * r()),
      dir: r() < 0.5 ? -1 : 1,
    });
  }
  return list;
}

function particlePos(q: ParticlesParams, pt: Particle, p: number, W: number, H: number) {
  const m = Math.max(40, q.sizeMax * 4);
  let x = pt.x;
  let y = pt.y;
  let o = pt.o;
  switch (q.motion) {
    case "drift":
      x += pt.amp * Math.sin(TAU * pt.f1 * p + pt.ph1);
      y += pt.amp * Math.cos(TAU * pt.f2 * p + pt.ph2);
      break;
    case "rise":
    case "fall": {
      const dir = q.motion === "rise" ? -1 : 1;
      const u = frac(pt.u + dir * pt.laps * p);
      y = -m + u * (H + 2 * m);
      x += 8 * Math.sin(TAU * pt.f1 * p + pt.ph1);
      // invisible in the outer half of the margin, so the wrap-around jump is never seen
      o *= smoothstep(-m * 0.5, 0, y) * (1 - smoothstep(H, H + m * 0.5, y));
      break;
    }
    case "orbit": {
      const dx = pt.x - W / 2;
      const dy = pt.y - H / 2;
      const rad = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx) + pt.dir * TAU * pt.laps * p;
      x = W / 2 + rad * Math.cos(a);
      y = H / 2 + rad * Math.sin(a);
      break;
    }
    case "twinkle":
      x += 3 * Math.sin(TAU * p + pt.ph1);
      o *= Math.pow(0.5 + 0.5 * Math.sin(TAU * pt.f1 * p + pt.ph1), 2);
      break;
  }
  return { x, y, o };
}

function getParticles(q: ParticlesParams, W: number, H: number) {
  const key = `${W}x${H}`;
  const hit = particleCache.get(q);
  if (hit && hit.key === key) return hit;
  const list = makeParticles(q, W, H);
  let pairs: [number, number][] = [];
  if (q.links && q.count > 1) {
    // Find every pair that comes within link distance at some point in the loop.
    const best = new Map<number, number>();
    const S = 48;
    for (let s = 0; s < S; s++) {
      const pos = list.map((pt) => particlePos(q, pt, s / S, W, H));
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) {
          const d = Math.hypot(pos[i].x - pos[j].x, pos[i].y - pos[j].y);
          if (d < q.linkDistance) {
            const k = i * 10000 + j;
            best.set(k, Math.min(best.get(k) ?? Infinity, d));
          }
        }
    }
    pairs = [...best.entries()]
      .sort((a, b) => a[1] - b[1])
      .slice(0, 400)
      .map(([k]) => [Math.floor(k / 10000), k % 10000]);
  }
  const entry = { key, list, pairs };
  particleCache.set(q, entry);
  return entry;
}

function particles(q: ParticlesParams, c: Ctx): Prim[] {
  const { list, pairs } = getParticles(q, c.W, c.H);
  const pos = list.map((pt) => particlePos(q, pt, c.p, c.W, c.H));
  const out: Prim[] = [];
  if (q.links) {
    for (const [i, j] of pairs) {
      const a = pos[i];
      const b = pos[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const vis = d < q.linkDistance ? (1 - d / q.linkDistance) * Math.min(a.o, b.o) / Math.max(0.01, q.opacityMax) : 0;
      out.push({
        kind: "line",
        id: c.id(`l${i}-${j}`),
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        stroke: q.linkColor,
        sw: q.linkWidth,
        o: q.linkOpacity * vis,
      });
    }
  }
  list.forEach((pt, i) => {
    const { x, y, o } = pos[i];
    if (q.shape === "square") {
      out.push({
        kind: "rect",
        id: c.id(`p${i}`),
        x: x - pt.size,
        y: y - pt.size,
        w: pt.size * 2,
        h: pt.size * 2,
        rx: pt.size * 0.3,
        fill: pt.color,
        o,
        rot: pt.dir * 360 * c.p,
      });
    } else {
      out.push({ kind: "circle", id: c.id(`p${i}`), cx: x, cy: y, r: pt.size, fill: pt.color, o });
    }
  });
  return out;
}

/* ---------- Dot-matrix text ---------- */

function dotText(q: DotTextParams, c: Ctx): Prim[] {
  const chars = [...(q.text || " ")];
  const cols = chars.length * (GLYPH_W + 1) - 1;
  const w = (cols - 1) * q.pitch;
  const h = (GLYPH_H - 1) * q.pitch;
  const x0 = c.cx - w / 2;
  const y0 = c.cy - h / 2;
  const p = c.p;
  const n = chars.length;
  const out: Prim[] = [];
  const lit: Prim[] = [];

  chars.forEach((ch, k) => {
    const g = glyph(ch);
    for (let row = 0; row < GLYPH_H; row++)
      for (let col = 0; col < GLYPH_W; col++) {
        const gx = k * (GLYPH_W + 1) + col;
        const x = x0 + gx * q.pitch;
        const y = y0 + row * q.pitch;
        const on = g[row][col];
        if (!on) {
          if (q.showOff) out.push({ kind: "circle", id: c.id(`o${k}-${row}-${col}`), cx: x, cy: y, r: q.dotSize, fill: q.offColor, o: 1 });
          continue;
        }
        let o = 1;
        let dy = 0;
        switch (q.effect) {
          case "type": {
            const tk = (0.6 * k) / Math.max(1, n);
            o = smoothstep(tk, tk + 0.025, p) * (1 - smoothstep(0.86, 0.97, p));
            break;
          }
          case "scan": {
            const scanX = lerp(-0.25, 1.25, p);
            const d = gx / Math.max(1, cols - 1) - scanX;
            o = 0.25 + 0.75 * Math.exp(-(d * d) / 0.006);
            break;
          }
          case "wave":
            dy = Math.sin(TAU * (p - gx / Math.max(8, cols))) * q.pitch * 0.7;
            break;
          case "blink":
            // separators on for the first half, dimmed for the second — like a clock
            if (ch === ":" || ch === ".") o = 0.12 + 0.88 * (1 - smoothstep(0.45, 0.5, p) + smoothstep(0.95, 1, p));
            break;
          case "glitch": {
            const seg = Math.floor(p * 16) % 16;
            o = hash(q.seed, k, row, col, seg) < 0.12 ? 0.15 : 1;
            break;
          }
          case "pulse":
            o = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(TAU * p - gx * 0.25));
            break;
        }
        lit.push({ kind: "circle", id: c.id(`d${k}-${row}-${col}`), cx: x, cy: y + dy, r: q.dotSize, fill: q.color, o });
      }
  });
  return [...out, ...lit];
}

/* ---------- Dot ring (progress / loader) ---------- */

function dotRing(q: DotRingParams, c: Ctx): Prim[] {
  const out: Prim[] = [];
  const lit: Prim[] = [];
  const n = Math.max(3, Math.round(q.dots));
  const p = c.p;
  let level = 0;
  if (q.mode === "fill") {
    const up = easings.easeInOut(clamp(p / 0.55));
    const down = easings.easeInOut(clamp((p - 0.85) / 0.15));
    level = q.value * (up - down);
  } else if (q.mode === "countdown") level = 1 - p;

  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (TAU * i) / n;
    const x = c.cx + q.radius * Math.cos(a);
    const y = c.cy + q.radius * Math.sin(a);
    if (q.showTrack) out.push({ kind: "circle", id: c.id(`t${i}`), cx: x, cy: y, r: q.dotSize, fill: q.trackColor, o: 1 });
    let o = 0;
    let r = q.dotSize;
    if (q.mode === "fill" || q.mode === "countdown") o = clamp(level * n - i);
    else if (q.mode === "spin") {
      const d = frac((p * n - i) / n) * n;
      o = d < q.tail ? 1 - d / q.tail : 0;
    } else {
      const v = Math.max(0, Math.cos(TAU * (p - i / n)));
      o = 0.12 + 0.88 * Math.pow(v, 3);
      r = q.dotSize * (0.7 + 0.3 * Math.pow(v, 3));
    }
    lit.push({ kind: "circle", id: c.id(`d${i}`), cx: x, cy: y, r, fill: q.color, o });
  }
  return [...out, ...lit];
}

/* ---------- Ripple (glyph pulse) ---------- */

function ripple(q: RippleParams, c: Ctx): Prim[] {
  const out: Prim[] = [];
  for (let k = 0; k < q.rings; k++) {
    const s = frac(c.p + k / q.rings);
    out.push({
      kind: "circle",
      id: c.id(`r${k}`),
      cx: c.cx,
      cy: c.cy,
      r: Math.max(0.01, s * q.maxRadius),
      stroke: q.color,
      sw: q.strokeWidth,
      o: Math.pow(1 - s, 1.5) * smoothstep(0, 0.06, s),
    });
  }
  if (q.centerDot) {
    const v = 0.5 + 0.5 * Math.cos(TAU * c.p * q.rings);
    out.push({ kind: "circle", id: c.id("c"), cx: c.cx, cy: c.cy, r: q.centerSize * (0.85 + 0.15 * v), fill: q.color, o: 1 });
  }
  return out;
}

/* ---------- Bars / equalizer ---------- */

function bars(q: BarsParams, c: Ctx): Prim[] {
  const r = rng(q.seed * 31 + 7);
  const n = Math.max(1, Math.round(q.count));
  const total = n * q.barWidth + (n - 1) * q.gap;
  const x0 = c.cx - total / 2;
  const out: Prim[] = [];
  for (let i = 0; i < n; i++) {
    const f1 = 1 + Math.floor(r() * 3);
    const f2 = 2 + Math.floor(r() * 3);
    const ph1 = r() * TAU;
    const ph2 = r() * TAU;
    const v = clamp(0.5 + 0.5 * (0.6 * Math.sin(TAU * f1 * c.p + ph1) + 0.4 * Math.sin(TAU * f2 * c.p + ph2)));
    const h = lerp(q.minHeight, q.maxHeight, v);
    const x = x0 + i * (q.barWidth + q.gap);
    if (q.style === "bars") {
      out.push({ kind: "rect", id: c.id(`b${i}`), x, y: c.cy - h / 2, w: q.barWidth, h, rx: q.barWidth / 2, fill: q.color, o: 1, rot: 0 });
    } else {
      const pitch = q.barWidth + q.gap;
      const k = Math.max(1, Math.floor(q.maxHeight / pitch));
      const level = (h / q.maxHeight) * k;
      for (let j = 0; j < k; j++) {
        const y = c.cy + (q.maxHeight / 2) - j * pitch - q.barWidth / 2;
        out.push({ kind: "circle", id: c.id(`b${i}-${j}`), cx: x + q.barWidth / 2, cy: y, r: q.barWidth / 2, fill: q.color, o: 0.12 + 0.88 * clamp(level - j) });
      }
    }
  }
  return out;
}

/* ---------- Dot grid ---------- */

function dotGrid(q: DotGridParams, c: Ctx): Prim[] {
  const out: Prim[] = [];
  const w = (q.cols - 1) * q.spacing;
  const h = (q.rows - 1) * q.spacing;
  const maxD = Math.hypot(w / 2, h / 2) || 1;
  for (let row = 0; row < q.rows; row++)
    for (let col = 0; col < q.cols; col++) {
      const x = c.cx - w / 2 + col * q.spacing;
      const y = c.cy - h / 2 + row * q.spacing;
      let v = 0;
      switch (q.effect) {
        case "wave":
          v = 0.5 + 0.5 * Math.sin(TAU * (c.p - col / q.cols));
          break;
        case "diagonal":
          v = 0.5 + 0.5 * Math.sin(TAU * (c.p - (col + row) / (q.cols + q.rows)));
          break;
        case "ripple": {
          const d = Math.hypot(x - c.cx, y - c.cy) / maxD;
          v = 0.5 + 0.5 * Math.sin(TAU * (c.p - d));
          break;
        }
        case "noise": {
          const f = 1 + Math.floor(hash(q.seed, row, col) * 3);
          v = 0.5 + 0.5 * Math.sin(TAU * f * c.p + hash(q.seed, col, row, 9) * TAU);
          break;
        }
        case "breathe":
          v = 0.5 + 0.5 * Math.sin(TAU * c.p);
          break;
      }
      out.push({
        kind: "circle",
        id: c.id(`g${row}-${col}`),
        cx: x,
        cy: y,
        r: q.dotSize * (1 - q.amount + q.amount * v),
        fill: q.color,
        o: 0.2 + 0.8 * v,
      });
    }
  return out;
}

/* ---------- Shape tween ---------- */

function shape(q: ShapeParams, c: Ctx): Prim[] {
  const raw = q.mode === "yoyo" ? (c.p < 0.5 ? c.p * 2 : 2 - c.p * 2) : c.p;
  const e = easings[q.easing](raw);
  const s = {
    x: lerp(q.from.x, q.to.x, e),
    y: lerp(q.from.y, q.to.y, e),
    scale: lerp(q.from.scale, q.to.scale, e),
    rotate: lerp(q.from.rotate, q.to.rotate, e),
    opacity: clamp(lerp(q.from.opacity, q.to.opacity, e)),
  };
  const cx = c.cx + s.x;
  const cy = c.cy + s.y;
  const w = q.width * s.scale;
  const h = q.height * s.scale;
  switch (q.kind) {
    case "circle":
      return [{ kind: "circle", id: c.id("s"), cx, cy, r: Math.max(0.01, w / 2), fill: q.color, o: s.opacity }];
    case "ring":
      return [{ kind: "circle", id: c.id("s"), cx, cy, r: Math.max(0.01, w / 2), stroke: q.color, sw: q.strokeWidth, o: s.opacity }];
    case "rect":
      return [{ kind: "rect", id: c.id("s"), x: cx - w / 2, y: cy - h / 2, w, h, rx: q.radius * s.scale, fill: q.color, o: s.opacity, rot: s.rotate }];
    case "line": {
      const a = (s.rotate * Math.PI) / 180;
      const dx = (Math.cos(a) * w) / 2;
      const dy = (Math.sin(a) * w) / 2;
      return [{ kind: "line", id: c.id("s"), x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy, stroke: q.color, sw: q.strokeWidth, o: s.opacity }];
    }
  }
}

/* ---------- Scene ---------- */

export function layerPrims(layer: Layer, scene: Scene, p: number): Prim[] {
  const c: Ctx = {
    W: scene.width,
    H: scene.height,
    cx: scene.width / 2,
    cy: scene.height / 2,
    p: frac(p),
    id: (s) => `${layer.id}.${s}`,
    scene,
  };
  let prims: Prim[];
  switch (layer.type) {
    case "particles":
      prims = particles(layer.params, c);
      break;
    case "dotText":
      prims = dotText(layer.params, c);
      break;
    case "dotRing":
      prims = dotRing(layer.params, c);
      break;
    case "ripple":
      prims = ripple(layer.params, c);
      break;
    case "bars":
      prims = bars(layer.params, c);
      break;
    case "dotGrid":
      prims = dotGrid(layer.params, c);
      break;
    case "shape":
      prims = shape(layer.params, c);
      break;
    case "sim":
      prims = sim(layer.params, c);
      break;
  }
  const { x, y, opacity } = layer;
  if (x === 0 && y === 0 && opacity === 1) return prims;
  return prims.map((pr) => {
    switch (pr.kind) {
      case "circle":
        return { ...pr, cx: pr.cx + x, cy: pr.cy + y, o: pr.o * opacity };
      case "rect":
        return { ...pr, x: pr.x + x, y: pr.y + y, o: pr.o * opacity };
      case "line":
        return { ...pr, x1: pr.x1 + x, y1: pr.y1 + y, x2: pr.x2 + x, y2: pr.y2 + y, o: pr.o * opacity };
    }
  });
}

/** Everything visible in the scene at phase p (0 → 1), bottom layer first. */
export function scenePrims(scene: Scene, p: number): Prim[] {
  return scene.layers.filter((l) => l.visible).flatMap((l) => layerPrims(l, scene, p));
}
