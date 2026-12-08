/**
 * Turning a picture into shape points, and storing those points compactly.
 * Pure functions: the canvas work that produces `Pixels` lives in sources.ts.
 */
import type { ShapePoint } from "../types";

/** RGBA pixels, row by row — the shape of ImageData. */
export type Pixels = { width: number; height: number; data: Uint8ClampedArray | number[] };

const hex2 = (n: number) => n.toString(16).padStart(2, "0");

/**
 * One point per `pitch`×`pitch` cell where the picture is visible, sampled at
 * the cell's centre. Points are relative to the picture's centre and keep the
 * pixel's colour. Row-major order.
 */
export function sampleGrid(
  px: Pixels,
  pitch: number,
  opts: { ignoreBackground: boolean; alphaMin?: number; bgTolerance?: number }
): ShapePoint[] {
  const { width: w, height: h, data } = px;
  const step = Math.max(1, pitch);
  const alphaMin = opts.alphaMin ?? 128;
  const tol = opts.bgTolerance ?? 40;
  const bg = [data[0], data[1], data[2]];
  const points: ShapePoint[] = [];
  for (let y = Math.floor(step / 2); y < h; y += step)
    for (let x = Math.floor(step / 2); x < w; x += step) {
      const i = (Math.floor(y) * w + Math.floor(x)) * 4;
      const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
      if (a < alphaMin) continue;
      if (opts.ignoreBackground && Math.hypot(r - bg[0], g - bg[1], b - bg[2]) <= tol) continue;
      points.push({ x: x - w / 2, y: y - h / 2, color: `#${hex2(r)}${hex2(g)}${hex2(b)}` });
    }
  return points;
}

/** Keeps at most `cap` points, spread evenly over the shape. */
export function thinPoints(points: ShapePoint[], cap: number): { points: ShapePoint[]; thinned: boolean } {
  if (points.length <= cap) return { points, thinned: false };
  const out: ShapePoint[] = [];
  for (let i = 0; i < cap; i++) out.push(points[Math.floor((i * points.length) / cap)]);
  return { points: out, thinned: true };
}

/* ---------- Compact storage ---------- */

const MAX_COLORS = 16;
/** Run symbols: "." is empty, a–p are palette entries 0–15. */
const SYMBOLS = "abcdefghijklmnop";

type Encoded = { v: 1; pitch: number; ox: number; oy: number; cols: number; rows: number; palette: string[]; cells: string };

function rgbOf(hex: string) {
  const n = parseInt(hex.slice(1, 7), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Up to 16 colours: the most common ones, every other colour mapped to its nearest. */
function buildPalette(points: ShapePoint[]) {
  const counts = new Map<string, number>();
  for (const p of points) counts.set(p.color, (counts.get(p.color) ?? 0) + 1);
  const palette = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_COLORS).map(([c]) => c);
  const rgb = palette.map(rgbOf);
  const index = new Map<string, number>();
  for (const color of counts.keys()) {
    const [r, g, b] = rgbOf(color);
    let best = 0;
    let bestD = Infinity;
    rgb.forEach(([pr, pg, pb], k) => {
      const d = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
      if (d < bestD) [best, bestD] = [k, d];
    });
    index.set(color, best);
  }
  return { palette, index };
}

/**
 * Stores grid points (as sampleGrid makes them) as JSON with a run-length
 * string of cells. Positions come back exactly; colours come back as their
 * palette entry (exact when the shape has 16 colours or fewer).
 */
export function encodePoints(points: ShapePoint[], pitch: number): string {
  if (!points.length) return JSON.stringify({ v: 1, pitch, ox: 0, oy: 0, cols: 0, rows: 0, palette: [], cells: "" } satisfies Encoded);
  const ox = Math.min(...points.map((p) => p.x));
  const oy = Math.min(...points.map((p) => p.y));
  const cols = Math.round((Math.max(...points.map((p) => p.x)) - ox) / pitch) + 1;
  const rows = Math.round((Math.max(...points.map((p) => p.y)) - oy) / pitch) + 1;
  const { palette, index } = buildPalette(points);
  const grid = new Array<string>(cols * rows).fill(".");
  for (const p of points) grid[Math.round((p.y - oy) / pitch) * cols + Math.round((p.x - ox) / pitch)] = SYMBOLS[index.get(p.color)!];
  let cells = "";
  for (let i = 0; i < grid.length; ) {
    let j = i + 1;
    while (j < grid.length && grid[j] === grid[i]) j++;
    cells += grid[i] + (j - i > 1 ? String(j - i) : "");
    i = j;
  }
  return JSON.stringify({ v: 1, pitch, ox, oy, cols, rows, palette, cells } satisfies Encoded);
}

export function decodePoints(data: string): ShapePoint[] {
  let e: Encoded;
  try {
    e = JSON.parse(data) as Encoded;
  } catch {
    return [];
  }
  if (!e || e.v !== 1 || typeof e.cells !== "string") return [];
  const points: ShapePoint[] = [];
  let cell = 0;
  for (const [, sym, run] of e.cells.matchAll(/([.a-p])(\d*)/g)) {
    const n = run ? Number(run) : 1;
    if (sym !== ".") {
      const color = e.palette[SYMBOLS.indexOf(sym)] ?? "#ffffff";
      for (let k = 0; k < n; k++) {
        const c = cell + k;
        points.push({ x: e.ox + (c % e.cols) * e.pitch, y: e.oy + Math.floor(c / e.cols) * e.pitch, color });
      }
    }
    cell += n;
  }
  return points;
}
