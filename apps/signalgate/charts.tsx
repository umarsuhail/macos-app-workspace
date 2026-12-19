"use client";
// The chart cards. Hand-drawn SVG, animated with motion.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { animate, AnimatePresence, m, useInView, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { ArrowLeftRight, BadgeCheck, CreditCard, Repeat, ShieldCheck, Smartphone, Store, Zap, type LucideIcon } from "lucide-react";
import { Badge } from "../native-kit/kit/badge";
import { Button } from "../native-kit/kit/button";
import { Card } from "../native-kit/kit/card";
import { NumberTicker } from "../native-kit/kit/number-ticker";
import { SegmentedControl } from "../native-kit/kit/segmented-control";
import { Sparkline } from "../native-kit/kit/stat";
import { cn } from "../native-kit/kit/utils";
import {
  barHeights, ENDPOINTS, errorBudget, HEALTH, HEAT, heatLevel, linePath, MIX, PLAN, pointAt, radarPoints, rankBy, SERVICES, THROUGHPUT, TRAFFIC,
} from "./model";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Width of an element, kept up to date. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** A card that rises into place the first time it scrolls into view. */
export function Reveal({ i = 0, className, children, label, id }: { i?: number; className?: string; children: ReactNode; label?: string; id?: string }) {
  return (
    <m.section
      id={id}
      aria-label={label}
      className={cn("min-w-0", className)}
      initial={{ opacity: 0, y: 22, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ type: "spring", stiffness: 170, damping: 24, delay: 0.08 + i * 0.07 }}
    >
      <Card className="flex h-full flex-col p-4">{children}</Card>
    </m.section>
  );
}

function Head({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <p className="text-[13px] text-muted-foreground">{sub}</p>
      </div>
      {children}
    </div>
  );
}

/* ---------- API calls: area chart, this quarter against last ---------- */

export function CallsChart({ i }: { i: number }) {
  const [box, w] = useWidth<HTMLDivElement>();
  const inView = useInView(box, { once: true, amount: 0.3 });
  const still = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const h = 190;
  const all = [...THROUGHPUT.now, ...THROUGHPUT.last];
  const domain: [number, number] = [Math.min(...all) - 2, Math.max(...all) + 1];
  const now = linePath(THROUGHPUT.now, { w, h }, 14, domain);
  const last = linePath(THROUGHPUT.last, { w, h }, 14, domain);
  const at = hover ?? THROUGHPUT.now.length - 1;
  const p = now.points[at];
  const q = last.points[at];
  const gain = THROUGHPUT.now[THROUGHPUT.now.length - 1] - THROUGHPUT.now[0];

  function pick(clientX: number) {
    const r = box.current?.getBoundingClientRect();
    if (!r || !w) return;
    const k = Math.round(((clientX - r.left) / r.width) * (THROUGHPUT.now.length - 1));
    setHover(Math.min(THROUGHPUT.now.length - 1, Math.max(0, k)));
  }

  return (
    <Reveal i={i} label="API calls" className="sg-c-calls">
      <Head title="API calls" sub={`Millions a day, last 12 weeks · up ${gain.toFixed(1)}M`}>
        <div className="flex items-center gap-3 text-[12px] text-muted-foreground">
          <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 rounded bg-primary" />This quarter</span>
          <span className="flex items-center gap-1.5"><i className="h-0 w-4 border-t border-dashed border-current" />Last quarter</span>
        </div>
      </Head>
      <div
        ref={box}
        className="relative mt-auto h-[190px] touch-pan-y"
        onPointerMove={e => pick(e.clientX)}
        onPointerDown={e => pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={`Calls rose from ${THROUGHPUT.now[0]} to ${THROUGHPUT.now[THROUGHPUT.now.length - 1]} million a day over 12 weeks; last quarter ended at ${THROUGHPUT.last[THROUGHPUT.last.length - 1]} million.`}
      >
        {w > 0 && (
          <svg width={w} height={h} className="absolute inset-0 overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="sg-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--primary)" stopOpacity="0.35" />
                <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75].map(t => (
              <line key={t} x1="0" x2={w} y1={h * t} y2={h * t} stroke="rgb(255 255 255 / 0.06)" />
            ))}
            <m.path
              d={now.area} fill="url(#sg-area)"
              initial={still ? false : { opacity: 0 }} animate={inView ? { opacity: 1 } : undefined}
              transition={{ duration: 1, delay: 0.9 }}
            />
            <m.path
              d={last.line} fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" strokeDasharray="4 5"
              initial={still ? false : { opacity: 0 }} animate={inView ? { opacity: 0.7 } : undefined}
              transition={{ duration: 0.8, delay: 0.5 }}
            />
            <m.path
              d={now.line} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
              initial={still ? false : { pathLength: 0 }} animate={inView ? { pathLength: 1 } : undefined}
              transition={{ duration: 1.5, ease: EASE, delay: 0.2 }}
            />
            {p && q && (
              <m.g initial={still ? false : { opacity: 0 }} animate={inView ? { opacity: 1 } : undefined} transition={{ delay: 1.5 }}>
                <line x1={p.x} x2={p.x} y1={0} y2={h} stroke="rgb(255 255 255 / 0.18)" strokeDasharray="2 4" />
                <circle cx={q.x} cy={q.y} r="3.5" fill="var(--background)" stroke="var(--muted-foreground)" strokeWidth="1.5" />
                <circle cx={p.x} cy={p.y} r="5" fill="var(--primary)" stroke="var(--background)" strokeWidth="2" />
                {hover === null && <circle cx={p.x} cy={p.y} r="5" className="sg-ping-svg" fill="none" stroke="var(--primary)" strokeWidth="2" />}
              </m.g>
            )}
          </svg>
        )}
        {p && (
          <m.div
            className="sg-tip"
            style={{ left: Math.min(Math.max(p.x, 70), w - 70), top: Math.max(p.y - 46, -6) }}
            initial={still ? false : { opacity: 0, y: 6 }} animate={inView ? { opacity: 1, y: 0 } : undefined}
            transition={{ delay: 1.6 }}
          >
            <b>{THROUGHPUT.weeks[at]}</b> · {THROUGHPUT.now[at].toFixed(1)}M
            <span className="text-[var(--sg-cyan)]"> +{(THROUGHPUT.now[at] - THROUGHPUT.last[at]).toFixed(1)}</span>
          </m.div>
        )}
      </div>
      <div className="mt-2 flex justify-between text-[12px] text-muted-foreground" aria-hidden="true">
        {THROUGHPUT.weeks.filter((_, k) => k % 3 === 0 || k === THROUGHPUT.weeks.length - 1).map(wk => <span key={wk}>{wk}</span>)}
      </div>
    </Reveal>
  );
}

/* ---------- API health: radar ---------- */

export function HealthRadar({ i }: { i: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const still = useReducedMotion();
  const t = useMotionValue(still ? 1 : 0);
  const c = { x: 120, y: 112 };
  const r = 74;
  const pts = useTransform(t, v => radarPoints(HEALTH.map(w => w.value * v), r, c).map(p => `${p.x},${p.y}`).join(" "));
  const [on, setOn] = useState<number | null>(null);

  useEffect(() => {
    if (!inView || still) return;
    const ctl = animate(t, 1, { duration: 1.3, ease: EASE, delay: 0.25 });
    return () => ctl.stop();
  }, [inView, still, t]);

  const ring = (s: number) => radarPoints(HEALTH.map(() => s), r, c).map(p => `${p.x},${p.y}`).join(" ");
  const corners = radarPoints(HEALTH.map(w => w.value), r, c);
  const tips = radarPoints(HEALTH.map(() => 1.28), r, c);
  const score = Math.round((HEALTH.reduce((a, w) => a + w.value, 0) / HEALTH.length) * 100);

  return (
    <Reveal i={i} label="API health" className="sg-c-radar" id="sg-health">
      <Head title="API health" sub="Six signals against their targets">
        <Badge variant="soft" size="sm"><ShieldCheck className="size-3" /> <NumberTicker value={score} suffix="% on target" /></Badge>
      </Head>
      <svg ref={ref} viewBox="0 0 240 224" className="mx-auto mt-auto w-full max-w-[300px] overflow-visible" role="img"
        aria-label={HEALTH.map(w => `${w.axis} ${w.read}`).join(", ")}>
        {[0.25, 0.5, 0.75, 1].map(s => (
          <polygon key={s} points={ring(s)} fill={s === 1 ? "rgb(255 255 255 / 0.02)" : "none"} stroke="rgb(255 255 255 / 0.09)" />
        ))}
        {radarPoints(HEALTH.map(() => 1), r, c).map((p, k) => (
          <line key={k} x1={c.x} y1={c.y} x2={p.x} y2={p.y} stroke="rgb(255 255 255 / 0.07)" />
        ))}
        <m.polygon points={pts} fill="color-mix(in srgb, var(--primary) 24%, transparent)" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" />
        {corners.map((p, k) => (
          <m.circle
            key={k} cx={p.x} cy={p.y} r={on === k ? 5 : 3.5} fill={on === k ? "var(--primary)" : "var(--background)"} stroke="var(--primary)" strokeWidth="2"
            initial={still ? false : { opacity: 0 }} animate={inView ? { opacity: 1 } : undefined} transition={{ delay: 1.2 + k * 0.06 }}
          />
        ))}
        {tips.map((p, k) => (
          <g key={k} onPointerEnter={() => setOn(k)} onPointerLeave={() => setOn(null)} className="cursor-default">
            <text x={p.x} y={p.y - 2} textAnchor="middle" fontSize="11" fill={on === k ? "var(--foreground)" : "var(--muted-foreground)"}>{HEALTH[k].axis}</text>
            <text x={p.x} y={p.y + 11} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="var(--foreground)">{HEALTH[k].read}</text>
          </g>
        ))}
      </svg>
    </Reveal>
  );
}

/* ---------- Calls by service and day: heatmap ---------- */

const SHADES = [10, 26, 46, 70, 96];

export function TrafficHeat({ i }: { i: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const still = useReducedMotion();
  const flat = HEAT.values.flat();
  const min = Math.min(...flat);
  const max = Math.max(...flat);
  return (
    <Reveal i={i} label="Calls by service" className="sg-c-heat">
      <Head title="Calls by day" sub="Millions a day per service, this week" />
      <div ref={ref} className="sg-heat mt-auto" role="table" aria-label="Calls a day by service">
        <div role="row" className="contents">
          <span role="columnheader" aria-label="Service" />
          {HEAT.days.map(d => <span key={d} role="columnheader" aria-label={d} className="sg-heat-h">{d.slice(0, 2)}</span>)}
        </div>
        {HEAT.rows.map((row, ri) => (
          <div key={row} role="row" className="contents">
            <span role="rowheader" className="sg-heat-r">{row}</span>
            {HEAT.values[ri].map((v, ci) => (
              <m.span
                key={ci} role="cell" title={`${row}, ${HEAT.days[ci]}: ${v}M calls`} aria-label={`${HEAT.days[ci]} ${v} million`}
                className="sg-heat-c"
                style={{ background: `color-mix(in srgb, var(--sg-cyan) ${SHADES[heatLevel(v, min, max)]}%, rgb(255 255 255 / 0.03))` }}
                initial={still ? false : { opacity: 0, scale: 0.4 }}
                animate={inView ? { opacity: 1, scale: 1 } : undefined}
                transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.2 + (ri + ci) * 0.045 }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[12px] text-muted-foreground" aria-hidden="true">
        Quieter
        {SHADES.map(s => <i key={s} className="size-2.5 rounded-[3px]" style={{ background: `color-mix(in srgb, var(--sg-cyan) ${s}%, rgb(255 255 255 / 0.03))` }} />)}
        Busier
      </div>
    </Reveal>
  );
}

/* ---------- Busiest endpoints: ranked bars ---------- */

export function EndpointRank({ i }: { i: number }) {
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const still = useReducedMotion();
  const rows = rankBy(ENDPOINTS, e => e.kcpm);
  return (
    <Reveal i={i} label="Busiest endpoints" className="sg-c-rank" id="sg-endpoints">
      <Head title="Busiest endpoints" sub="Thousand calls a minute" />
      <ol ref={ref} className="mt-auto grid gap-3">
        {rows.map(({ item, width }, k) => (
          <li key={item.path} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
            <span className="truncate font-mono text-[12px] text-muted-foreground" title={item.path}>{item.path}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
              <m.span
                className={cn("block h-full rounded-full", k === 0 ? "bg-gradient" : "bg-[color-mix(in_srgb,var(--sg-cyan)_55%,transparent)]")}
                initial={still ? false : { width: "0%" }}
                animate={inView ? { width: `${width}%` } : undefined}
                style={still ? { width: `${width}%` } : undefined}
                transition={{ type: "spring", stiffness: 90, damping: 18, delay: 0.25 + k * 0.1 }}
              />
            </span>
            <span className="text-right font-medium">{inView ? <NumberTicker value={item.kcpm} decimals={1} /> : item.kcpm.toFixed(1)}</span>
          </li>
        ))}
      </ol>
    </Reveal>
  );
}

/* ---------- Traffic today: a curve with a moving now marker ---------- */

export function TrafficToday({ i }: { i: number }) {
  const [box, w] = useWidth<HTMLDivElement>();
  const inView = useInView(box, { once: true, amount: 0.4 });
  const still = useReducedMotion();
  const h = 96;
  const curve = linePath(TRAFFIC.kcpm, { w, h }, 10);
  const t = useMotionValue(still ? TRAFFIC.nowAt : 0);
  const cx = useTransform(t, v => pointAt(curve.points, v).x);
  const cy = useTransform(t, v => pointAt(curve.points, v).y);
  const clip = useTransform(t, v => v * w);
  const end = pointAt(curve.points, TRAFFIC.nowAt);
  const rate = (() => {
    const k = TRAFFIC.nowAt * (TRAFFIC.kcpm.length - 1);
    const a = Math.floor(k);
    const b = Math.min(a + 1, TRAFFIC.kcpm.length - 1);
    return TRAFFIC.kcpm[a] + (TRAFFIC.kcpm[b] - TRAFFIC.kcpm[a]) * (k - a);
  })();

  useEffect(() => {
    if (!inView || still || !w) return;
    const ctl = animate(t, TRAFFIC.nowAt, { duration: 1.8, ease: EASE, delay: 0.3 });
    return () => ctl.stop();
  }, [inView, still, t, w]);

  return (
    <Reveal i={i} label="Traffic today" className="sg-c-traffic">
      <Head title="Traffic today" sub={`${rate.toFixed(1)}k calls a minute now, rising`}>
        <Badge variant="outline" size="sm"><Zap className="size-3" /> {TRAFFIC.next}</Badge>
      </Head>
      <div ref={box} className="relative mt-auto h-[96px]" role="img" aria-label={`${rate.toFixed(1)} thousand calls a minute and rising; ${TRAFFIC.next}.`}>
        {w > 0 && (
          <svg width={w} height={h} className="absolute inset-0 overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="sg-traffic" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--sg-blue)" stopOpacity="0.45" />
                <stop offset="1" stopColor="var(--sg-blue)" stopOpacity="0" />
              </linearGradient>
              <clipPath id="sg-traffic-past"><m.rect x="0" y="-10" height={h + 20} width={clip} /></clipPath>
            </defs>
            <path d={curve.line} fill="none" stroke="rgb(255 255 255 / 0.16)" strokeWidth="2" strokeDasharray="3 5" />
            <g clipPath="url(#sg-traffic-past)">
              <path d={curve.area} fill="url(#sg-traffic)" />
              <path d={curve.line} fill="none" stroke="var(--sg-blue)" strokeWidth="2.5" strokeLinecap="round" />
            </g>
            <m.line x1={cx} x2={cx} y1={0} y2={h} stroke="rgb(255 255 255 / 0.2)" />
            <m.circle cx={cx} cy={cy} r="5.5" fill="var(--sg-blue)" stroke="var(--background)" strokeWidth="2" />
          </svg>
        )}
        {w > 0 && (
          <m.div
            className="sg-tip" style={{ left: Math.min(Math.max(end.x, 44), w - 44), top: end.y - 40 }}
            initial={still ? false : { opacity: 0, y: 6 }} animate={inView ? { opacity: 1, y: 0 } : undefined} transition={{ delay: 2 }}
          >
            Now · {rate.toFixed(1)}k/min
          </m.div>
        )}
      </div>
      <div className="mt-2 flex justify-between text-[12px] text-muted-foreground" aria-hidden="true">
        {TRAFFIC.labels.map(l => <span key={l}>{l}:00</span>)}
      </div>
    </Reveal>
  );
}

/* ---------- Calls by service: concentric rings ---------- */

export function MixRings({ i }: { i: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const still = useReducedMotion();
  const radii = [45, 36, 27, 18];
  return (
    <Reveal i={i} label="Call share" className="sg-c-mix">
      <Head title="Call share" sub={`This month's ${MIX.total}${MIX.unit.split(" ")[0]} calls by service`} />
      <div className="mt-auto flex items-center gap-5">
        <div className="relative size-[140px] shrink-0">
          <svg ref={ref} viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
            {MIX.items.map((it, k) => (
              <g key={it.name}>
                <circle cx="50" cy="50" r={radii[k]} fill="none" stroke="rgb(255 255 255 / 0.06)" strokeWidth="6.5" />
                <m.circle
                  cx="50" cy="50" r={radii[k]} fill="none" stroke={it.color} strokeWidth="6.5" strokeLinecap="round"
                  initial={still ? false : { pathLength: 0 }}
                  animate={inView ? { pathLength: it.share / 100 } : undefined}
                  style={still ? { pathLength: it.share / 100 } : undefined}
                  transition={{ duration: 1.4, ease: EASE, delay: 0.25 + k * 0.18 }}
                />
              </g>
            ))}
          </svg>
          <div className="absolute inset-0 grid place-content-center text-center leading-tight">
            <span className="text-base font-semibold"><NumberTicker value={MIX.total} decimals={1} />B</span>
          </div>
        </div>
        <ul className="grid gap-2.5">
          {MIX.items.map(it => (
            <li key={it.name} className="flex items-start gap-2">
              <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: it.color }} />
              <span className="leading-tight">
                <span className="block text-[13px] text-muted-foreground">{it.name}</span>
                <span className="text-lg font-medium"><NumberTicker value={it.share} suffix="%" /></span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Reveal>
  );
}

/* ---------- Customers onboarded: bars with a hover pill ---------- */

export function PlanBars({ i }: { i: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const still = useReducedMotion();
  const [span, setSpan] = useState("12");
  const [on, setOn] = useState<number>(PLAN.now);
  const n = Number(span);
  const values = PLAN.values.slice(0, n);
  const heights = barHeights(values, 4);
  const peak = Math.max(...values);
  const pick = Math.min(on, n - 1);

  return (
    <Reveal i={i} label="Customers onboarded" className="sg-c-plan">
      <Head title="Customers onboarded" sub={`Thousands a month, peak ${peak.toFixed(1)}k`}>
        <div className="flex items-center gap-2">
          <SegmentedControl
            variant="glass" size="sm" value={span} onValueChange={setSpan} aria-label="How far ahead"
            options={[{ value: "6", label: "6 mo" }, { value: "12", label: "12 mo" }]}
          />
          <Button variant="glass" size="icon-sm" aria-label="Compare with last year"><ArrowLeftRight className="size-4" /></Button>
        </div>
      </Head>
      <div ref={ref} className="sg-bars mt-auto" role="group" aria-label="Customers onboarded by month" onPointerLeave={() => setOn(PLAN.now)}>
        {values.map((v, k) => (
          <button
            key={PLAN.months[k]} type="button" className="sg-bar"
            data-on={k === pick ? "" : undefined} data-now={k === PLAN.now ? "" : undefined}
            onPointerEnter={() => setOn(k)} onFocus={() => setOn(k)}
            aria-label={`${PLAN.months[k]}: ${v} thousand customers`}
          >
            <span className="sg-bar-track">
              <AnimatePresence>
                {k === pick && (
                  <m.b
                    key="tip" className="sg-tip sg-tip-bar"
                    style={{ bottom: `calc(${heights[k] * 0.86}% + 8px)` }}
                    initial={{ opacity: 0, y: 6, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.18 }}
                  >
                    {PLAN.months[k]} · {v}k
                  </m.b>
                )}
              </AnimatePresence>
              <m.i
                initial={still ? false : { scaleY: 0 }}
                animate={inView ? { scaleY: 1 } : undefined}
                style={{ height: `${heights[k] * 0.86}%` }}
                transition={{ type: "spring", stiffness: 120, damping: 16, delay: 0.15 + k * 0.05 }}
              />
            </span>
            <span className="sg-bar-m">{PLAN.months[k]}</span>
          </button>
        ))}
      </div>
    </Reveal>
  );
}

/* ---------- The four services ---------- */

const ICONS: Record<string, LucideIcon> = { onboarding: BadgeCheck, sellers: Store, esim: Smartphone, porting: Repeat };

export function ServiceCards({ i }: { i: number }) {
  return (
    <div className="sg-c-services sg-services" role="group" aria-label="Services">
      {SERVICES.map((sv, k) => {
        const Icon = ICONS[sv.id] ?? CreditCard;
        const slow = sv.status !== "Healthy";
        return (
          <Reveal key={sv.id} i={i + k} label={sv.name} id={`sg-service-${sv.id}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="grid size-9 place-items-center rounded-xl bg-primary/12 text-primary"><Icon className="size-[18px]" /></span>
              <Badge
                variant={slow ? "outline" : "soft"} size="sm"
                className={slow ? "border-[var(--sg-amber)]/40 text-[var(--sg-amber)]" : undefined}
              >
                <span className={cn("sg-dot", slow && "sg-dot-warn")} />{sv.status}
              </Badge>
            </div>
            <div className="mt-3 text-[13px] text-muted-foreground">{sv.name}</div>
            <div className="sg-big"><NumberTicker value={sv.calls} decimals={1} /><small>M calls</small></div>
            <Sparkline data={sv.trend} tone="primary" className="mt-2 h-8" />
            <div className="mt-2 flex justify-between text-[12px] text-muted-foreground">
              <span>p95 <b className="font-medium text-foreground">{sv.p95} ms</b></span>
              <span><b className="font-medium text-foreground">{sv.success}%</b> ok</span>
            </div>
          </Reveal>
        );
      })}
    </div>
  );
}

/* ---------- Error budgets: how much failure each service has left against its target ---------- */

const TARGETS = ["99", "99.5", "99.9"];

export function ErrorBudgets({ i }: { i: number }) {
  const [target, setTarget] = useState("99");
  const goal = Number(target);
  const rows = SERVICES.map(sv => ({ sv, budget: errorBudget(sv.success, goal) }));
  const spent = rows.filter(r => r.budget.left === 0).length;
  return (
    <Reveal i={i} label="Error budgets" className="sg-c-slo" id="sg-slo">
      <Head
        title="Error budgets"
        sub={spent ? `${spent} of ${rows.length} services have spent their budget at ${target}%` : `Every service is within its ${target}% target`}
      >
        <SegmentedControl
          variant="glass" size="sm" value={target} onValueChange={setTarget} aria-label="Success target"
          options={TARGETS.map(t => ({ value: t, label: `${t}%` }))}
        />
      </Head>
      <ul className="grid gap-3 @2xl:grid-cols-2">
        {rows.map(({ sv, budget }) => {
          const tone = budget.left === 0 ? "var(--destructive, #f87171)" : budget.left < 0.25 ? "var(--sg-amber)" : "var(--primary)";
          return (
            <li key={sv.id} className="grid gap-1.5">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-medium">{sv.name}</span>
                <span className="shrink-0 text-[12px] text-muted-foreground">
                  {budget.left === 0 ? "Budget spent" : `${Math.round(budget.left * 100)}% left`}
                </span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-white/10" role="meter" aria-label={`${sv.name} error budget left`}
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(budget.left * 100)}
              >
                <div className="sg-budget h-full rounded-full" style={{ width: `${budget.left * 100}%`, background: tone }} />
              </div>
              <div className="text-[12px] text-muted-foreground">
                {sv.success}% ok · failing at {budget.burn.toFixed(1)}× the allowed rate
              </div>
            </li>
          );
        })}
      </ul>
    </Reveal>
  );
}
