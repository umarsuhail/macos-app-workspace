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
