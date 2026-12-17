// Tidewell: sample data for a kelp farm, and the small sums the charts need.
// Everything here is made up for the concept; swap in real readings.

export type Size = { w: number; h: number };
export type Point = { x: number; y: number };

/** The scene is drawn in this coordinate space and cropped like `preserveAspectRatio="xMidYMid slice"`. */
export const SCENE: Size = { w: 1600, h: 1000 };

/** Where a point of the scene lands in a box that shows the scene with a slice crop. */
export function slicePoint(p: Point, scene: Size, box: Size) {
  if (!box.w || !box.h) return { left: 0, top: 0 };
  const s = Math.max(box.w / scene.w, box.h / scene.h);
  const ox = (box.w - scene.w * s) / 2;
  const oy = (box.h - scene.h * s) / 2;
  return { left: ox + p.x * s, top: oy + p.y * s };
}

/** Ring segments for a donut whose circumference is `circ`, with `gap` between them. */
export function donutSegments(values: number[], circ: number, gap: number) {
  const total = values.reduce((a, b) => a + b, 0);
  let at = 0;
  return values.map(v => {
    const share = total ? (v / total) * circ : 0;
    const seg = { offset: at, length: share ? Math.max(0, share - gap) : 0 };
    at += share;
    return seg;
  });
}

/** Dash lengths for a half-circle gauge of radius r filled to `share` (0 to 1). */
export function gaugeArc(share: number, r: number) {
  const total = Math.PI * r;
  return { total, filled: total * Math.min(1, Math.max(0, share)) };
}

/** Bar heights in % of the tallest, never below `floor`. */
export function barHeights(values: number[], floor: number) {
  const max = Math.max(0, ...values);
  return values.map(v => (max ? Math.max(floor, (v / max) * 100) : floor));
}

/** A line through `values` spread across the box, plus the area under it. `pad` keeps the ends of the range off the edges. */
export function linePath(values: number[], box: Size, pad: number, domain?: [number, number]) {
  if (!values.length) return { points: [] as Point[], line: "", area: "" };
  const [min, max] = domain ?? [Math.min(...values), Math.max(...values)];
  const span = max - min;
  const step = values.length > 1 ? box.w / (values.length - 1) : 0;
  const points = values.map((v, i) => ({
    x: i * step,
    y: span ? pad + (1 - (v - min) / span) * (box.h - pad * 2) : box.h / 2,
  }));
  const line = points.map((q, i) => `${i ? "L" : "M"}${+q.x.toFixed(2)} ${+q.y.toFixed(2)}`).join("");
  const last = points[points.length - 1];
  const area = `${line}L${+last.x.toFixed(2)} ${box.h}L${+points[0].x.toFixed(2)} ${box.h}Z`;
  return { points, line, area };
}

/** The point a share (0 to 1) of the way across a polyline whose x grows left to right. */
export function pointAt(points: Point[], share: number): Point {
  if (!points.length) return { x: 0, y: 0 };
  const first = points[0];
  const last = points[points.length - 1];
  const x = first.x + (last.x - first.x) * Math.min(1, Math.max(0, share));
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (x <= b.x) {
      const t = b.x === a.x ? 0 : (x - a.x) / (b.x - a.x);
      return { x, y: a.y + (b.y - a.y) * t };
    }
  }
  return { x: last.x, y: last.y };
}

/** Corners of a radar shape: each value is a share of the radius (clamped 0 to 1), first axis straight up, then clockwise. */
export function radarPoints(values: number[], r: number, c: Point): Point[] {
  return values.map((v, i) => {
    const a = (Math.PI * 2 * i) / values.length - Math.PI / 2;
    const d = r * Math.min(1, Math.max(0, v));
    return { x: d ? c.x + Math.cos(a) * d : c.x, y: d ? c.y + Math.sin(a) * d : c.y };
  });
}

/** Which of 5 shades (0 to 4) a reading gets between min and max. */
export function heatLevel(v: number, min: number, max: number) {
  if (max <= min) return 0;
  return Math.round(Math.min(1, Math.max(0, (v - min) / (max - min))) * 4);
}

/** Items sorted high to low by `value`, each with a width in % of the top one. */
export function rankBy<T>(items: T[], value: (t: T) => number) {
  const sorted = [...items].sort((a, b) => value(b) - value(a));
  const top = sorted.length ? value(sorted[0]) : 0;
  return sorted.map(item => ({ item, width: top ? (value(item) / top) * 100 : 0 }));
}

export type Layer = "temp" | "depth" | "nutrients" | "growth";

export const LAYERS: { id: Layer; label: string }[] = [
  { id: "temp", label: "Temperature" },
  { id: "depth", label: "Depth" },
  { id: "nutrients", label: "Nutrients" },
  { id: "growth", label: "Growth" },
];

export type Pin = Point & {
  id: string;
  name: string;
  /** What the pin shows for each layer. */
  read: Record<Layer, string>;
  alert?: string;
};

export const PINS: Pin[] = [
  { id: "mast", name: "Met buoy", x: 520, y: 190, read: { temp: "16.8°C air", depth: "Moored 22 m", nutrients: "Wind 11 kn", growth: "Swell 0.6 m" } },
  { id: "l12", name: "Line 12", x: 979, y: 263, read: { temp: "17.1°C", depth: "4.5 m", nutrients: "NO₃ 6.2 µM", growth: "+3.1%/day" } },
  { id: "probe", name: "Nutrient probe B", x: 300, y: 640, read: { temp: "17.6°C", depth: "6 m", nutrients: "NO₃ 4.8 µM", growth: "Logging" } },
  { id: "l04", name: "Line 04", x: 552, y: 409, read: { temp: "18.2°C", depth: "3.8 m", nutrients: "NO₃ 3.9 µM", growth: "+1.2%/day" } },
  { id: "l07", name: "Line 07", x: 647, y: 550, alert: "Ready to harvest", read: { temp: "17.4°C", depth: "4 m", nutrients: "NO₃ 5.5 µM", growth: "2.3 kg/m" } },
];

export const OVERVIEW = {
  biomass: { value: 42.6, unit: "t", status: "On track", trend: [31, 32.4, 33.1, 35.6, 36.2, 38.9, 40.1, 42.6] },
  lines: { value: 18, of: 20, status: "2 low" },
  sea: { value: 17.4, unit: "°C", status: "Steady" },
  vigour: { value: 91, label: "Line vigour" },
};

export const TASK = {
  code: "HV-218",
  title: "Line 07 · Harvest",
  lead: { name: "Karim Daoud", role: "Boat lead" },
  steps: ["Boat out", "Cut and lift", "Rinse on deck", "Landed and weighed"],
  done: 3,
};

export const MESSAGES = [
  { name: "Karim Daoud", text: "Line 07 lifted, 2.3 kg a metre. Heading in.", time: "09:42" },
  { name: "Leila Haddad", text: "Probe B nitrate dipped after the tide turned.", time: "08:15" },
  { name: "Tomas Reyes", text: "Drying racks cleared for today's landing.", time: "07:30" },
];

export const MIX = {
  total: 64.2,
  items: [
    { name: "Sugar kelp", share: 52, color: "var(--tw-teal)" },
    { name: "Dulse", share: 27, color: "var(--tw-coral)" },
    { name: "Sea lettuce", share: 21, color: "var(--tw-sea)" },
  ],
};

export const PLAN = {
  months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  tonnes: [6.4, 8.1, 11.6, 14.2, 12.8, 9.3, 4.1, 2.2, 1.6, 2.9, 4.4, 5.6],
  /** Index of the month we're in. */
  now: 0,
};

/** Biomass on the lines, tonnes, for the last 12 weeks, with last season beside it. */
export const GROWTH = {
  weeks: ["W40", "W41", "W42", "W43", "W44", "W45", "W46", "W47", "W48", "W49", "W50", "W51"],
  now: [24.1, 25.6, 27.9, 28.4, 30.2, 31.6, 33.1, 35.6, 36.2, 38.9, 40.1, 42.6],
  last: [22.8, 23.5, 24.9, 26.1, 26.8, 28.3, 29.0, 30.4, 31.8, 32.5, 34.2, 35.1],
};

/** Water quality at probe B as a share of the ideal band for kelp (1 is the middle of the band). */
export const WATER = [
  { axis: "Temp", value: 0.82, read: "17.4°C" },
  { axis: "Salinity", value: 0.9, read: "34.1 psu" },
  { axis: "Nitrate", value: 0.64, read: "4.8 µM" },
  { axis: "pH", value: 0.88, read: "8.1" },
  { axis: "Oxygen", value: 0.94, read: "7.9 mg/L" },
  { axis: "Light", value: 0.7, read: "410 µmol" },
];

/** Daily growth by line block (rows) and day (columns), % a day. */
export const HEAT = {
  rows: ["Block A", "Block B", "Block C", "Block D", "Block E"],
  days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  values: [
    [2.1, 2.4, 2.8, 3.1, 2.9, 2.6, 2.2],
    [1.6, 1.9, 2.3, 2.7, 3.0, 2.8, 2.5],
    [1.2, 1.4, 1.9, 2.2, 2.6, 2.9, 3.1],
    [0.8, 1.1, 1.3, 1.8, 2.1, 2.4, 2.7],
    [0.6, 0.7, 1.0, 1.2, 1.5, 1.9, 2.2],
  ],
};

/** Yield so far by line, kg a metre. */
export const YIELD = [
  { line: "Line 07", kg: 2.3 },
  { line: "Line 12", kg: 2.1 },
  { line: "Line 03", kg: 1.9 },
  { line: "Line 16", kg: 1.6 },
  { line: "Line 04", kg: 1.2 },
];

/** Tide height through today, metres, every two hours from 00:00; `nowAt` is the share of the day gone. */
export const TIDE = {
  heights: [1.1, 1.7, 2.3, 2.1, 1.3, 0.6, 0.4, 0.9, 1.8, 2.4, 2.2, 1.5, 1.0],
  labels: ["00", "06", "12", "18", "24"],
  nowAt: 0.41,
  next: "High 19:10",
};

/** A message that arrives a few seconds after the page opens. */
export const INCOMING = { name: "Leila Haddad", text: "Line 16 float is riding low, sending a diver.", time: "now" };
