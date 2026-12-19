// Signalgate: sample data for a telecom API platform, and the small sums the charts need.
// Everything here is made up for the concept; swap in real readings.

export type Size = { w: number; h: number };
export type Point = { x: number; y: number };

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

/** The four API services the platform runs. */
export const SERVICES = [
  { id: "onboarding", name: "Customer onboarding", short: "Onboarding", calls: 18.4, p95: 142, success: 99.2, status: "Healthy", trend: [11, 12.4, 13.1, 14.6, 15.2, 16.9, 17.1, 18.4] },
  { id: "sellers", name: "Seller onboarding", short: "Sellers", calls: 6.2, p95: 268, success: 96.8, status: "Slow", trend: [4.1, 4.4, 4.9, 5.1, 5.6, 5.4, 5.9, 6.2] },
  { id: "esim", name: "eSIM activation", short: "eSIM", calls: 11.7, p95: 118, success: 99.6, status: "Healthy", trend: [6.2, 7.1, 7.9, 8.6, 9.4, 10.2, 11.1, 11.7] },
  { id: "porting", name: "Number porting", short: "Porting", calls: 3.9, p95: 211, success: 98.1, status: "Healthy", trend: [3.1, 3.3, 3.2, 3.5, 3.6, 3.4, 3.8, 3.9] },
];

export const OVERVIEW = {
  calls: { value: 40.2, unit: "M", status: "On track", trend: [31, 32.4, 33.1, 35.6, 36.2, 38.9, 39.1, 40.2] },
  endpoints: { value: 18, of: 20, status: "2 slow", slow: [13, 17] },
  latency: { value: 184, unit: "ms", status: "Steady" },
  success: { value: 98, label: "Success rate" },
};

export const TASK = {
  code: "CHG-218",
  title: "Number porting v2 · Rollout",
  lead: { name: "Karim Daoud", role: "Release lead" },
  steps: ["Canary 5%", "Partners 25%", "Half of traffic", "All traffic"],
  done: 3,
  waiting: "Half of traffic is healthy, waiting on sign-off",
  finished: "Live for all traffic, no new errors",
  action: "Roll out to all",
};

export const MESSAGES = [
  { name: "Karim Daoud", text: "Porting v2 is at half of traffic with no rise in errors.", time: "09:42" },
  { name: "Leila Haddad", text: "Seller ID checks answer in under 2 s again.", time: "08:15" },
  { name: "Tomas Reyes", text: "eSIM sandbox keys sent to two new partners.", time: "07:30" },
];

/** A message that arrives a few seconds after the list comes into view. */
export const INCOMING = { name: "Leila Haddad", text: "Onboarding webhook retries are rising for one partner, looking now.", time: "now" };

/** Share of this month's calls by service. */
export const MIX = {
  total: 1.2,
  unit: "B calls",
  items: [
    { name: "Customer onboarding", share: 38, color: "var(--sg-cyan)" },
    { name: "eSIM activation", share: 27, color: "var(--sg-violet)" },
    { name: "Seller onboarding", share: 21, color: "var(--sg-blue)" },
    { name: "Number porting", share: 14, color: "var(--sg-amber)" },
  ],
};

/** Customers onboarded a month, thousands. */
export const PLAN = {
  months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  values: [16.4, 18.1, 21.6, 24.2, 22.8, 19.3, 14.1, 12.2, 15.6, 19.9, 23.4, 26.6],
  /** Index of the month we're in. */
  now: 0,
};

/** API calls a day, millions, for the last 12 weeks, with the quarter before beside it. */
export const THROUGHPUT = {
  weeks: ["W40", "W41", "W42", "W43", "W44", "W45", "W46", "W47", "W48", "W49", "W50", "W51"],
  now: [24.1, 25.6, 27.9, 28.4, 30.2, 31.6, 33.1, 35.6, 36.2, 38.4, 39.1, 40.2],
  last: [22.8, 23.5, 24.9, 26.1, 26.8, 28.3, 29.0, 30.4, 31.8, 32.5, 34.2, 35.1],
};

/** Six signals as a share of their target (1 is right on target). */
export const HEALTH = [
  { axis: "Uptime", value: 0.96, read: "99.98%" },
  { axis: "Latency", value: 0.78, read: "184 ms" },
  { axis: "Success", value: 0.9, read: "98.4%" },
  { axis: "Webhooks", value: 0.84, read: "99.1% sent" },
  { axis: "Auth", value: 0.93, read: "41 ms" },
  { axis: "Quota", value: 0.68, read: "32% left" },
];

/** Calls by service (rows) and day (columns), millions. */
export const HEAT = {
  rows: ["Onboarding", "Sellers", "eSIM", "Porting"],
  days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  values: [
    [16.2, 17.8, 18.6, 19.2, 18.8, 12.4, 10.8],
    [5.2, 5.9, 6.7, 7.4, 7.0, 3.1, 2.5],
    [9.8, 10.9, 11.6, 12.3, 13.8, 14.6, 12.0],
    [3.6, 3.9, 4.3, 4.1, 3.8, 2.2, 1.9],
  ],
};

/** The busiest endpoints, thousand calls a minute. */
export const ENDPOINTS = [
  { path: "/customers", kcpm: 18.4 },
  { path: "/esim/activate", kcpm: 12.9 },
  { path: "/auth/token", kcpm: 11.2 },
  { path: "/sellers/verify", kcpm: 7.6 },
  { path: "/porting/requests", kcpm: 4.1 },
];

/** Calls through today, thousand a minute, every two hours from 00:00; `nowAt` is the share of the day gone. */
export const TRAFFIC = {
  kcpm: [9.8, 7.1, 6.2, 7.9, 14.5, 22.8, 27.1, 29.6, 28.2, 31.4, 26.7, 19.3, 13.1],
  labels: ["00", "06", "12", "18", "24"],
  nowAt: 0.41,
  next: "Peak 18:40",
};

/** Targets the alerts and error budgets measure against. */
export const SLO = { latencyMs: 250, success: 99, signal: 0.7 };

type ServiceRow = (typeof SERVICES)[number];
type HealthRow = (typeof HEALTH)[number];

/**
 * How much of a service's error budget is used: `burn` is failures as a multiple of
 * what the target allows (1 means exactly on budget) and `left` the share still unspent.
 */
export function errorBudget(successPct: number, targetPct: number) {
  const allowed = Math.max(0.0001, 100 - targetPct);
  const failed = Math.max(0, 100 - successPct);
  const burn = failed / allowed;
  return { allowed, failed, burn, left: Math.max(0, 1 - burn) };
}

export type Alert = { id: string; severity: "critical" | "warning"; title: string; detail: string; target: string };

/** Alerts worked out from the readings against SLO: failing services first, then slow ones, weak signals and slow endpoints. */
export function alertsFor(services: readonly ServiceRow[], health: readonly HealthRow[], endpoints: { value: number; of: number }): Alert[] {
  const critical: Alert[] = [];
  const warning: Alert[] = [];
  for (const sv of services) {
    if (sv.success < SLO.success) {
      critical.push({ id: `success-${sv.id}`, severity: "critical", title: `${sv.name} is failing too often`, detail: `${sv.success}% of calls succeed, below the ${SLO.success}% target`, target: `sg-service-${sv.id}` });
    }
    if (sv.p95 > SLO.latencyMs) {
      warning.push({ id: `latency-${sv.id}`, severity: "warning", title: `${sv.name} is slow`, detail: `p95 latency is ${sv.p95} ms, over the ${SLO.latencyMs} ms target`, target: `sg-service-${sv.id}` });
    }
  }
  for (const h of health) {
    if (h.value < SLO.signal) {
      warning.push({ id: `signal-${h.axis}`, severity: "warning", title: `${h.axis} is low`, detail: `At ${Math.round(h.value * 100)}% of its target (${h.read})`, target: "sg-health" });
    }
  }
  const slow = endpoints.of - endpoints.value;
  if (slow > 0) {
    warning.push({ id: "endpoints-slow", severity: "warning", title: `${slow} endpoint${slow === 1 ? " is" : "s are"} slower than target`, detail: `${endpoints.value} of ${endpoints.of} endpoints are within target`, target: "sg-overview" });
  }
  return [...critical, ...warning];
}

export type SearchHit = { kind: "Service" | "Endpoint" | "Signal"; label: string; detail: string; target: string };

/** Matches every word of the query against services, endpoints and health signals. */
export function searchDashboard(query: string): SearchHit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const all: (SearchHit & { words: string })[] = [
    ...SERVICES.map(sv => ({ kind: "Service" as const, label: sv.name, detail: `${sv.calls}M calls · p95 ${sv.p95} ms · ${sv.status}`, target: `sg-service-${sv.id}`, words: `${sv.name} ${sv.short} ${sv.id} ${sv.status}` })),
    ...ENDPOINTS.map(e => ({ kind: "Endpoint" as const, label: e.path, detail: `${e.kcpm}k calls a minute`, target: "sg-endpoints", words: e.path.replace(/\//g, " ") })),
    ...HEALTH.map(h => ({ kind: "Signal" as const, label: h.axis, detail: `${h.read} · ${Math.round(h.value * 100)}% of target`, target: "sg-health", words: h.axis })),
  ];
  return all
    .filter(item => words.every(w => item.words.toLowerCase().includes(w)))
    .map(item => ({ kind: item.kind, label: item.label, detail: item.detail, target: item.target }));
}
