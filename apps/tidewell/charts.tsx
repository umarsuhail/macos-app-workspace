"use client";
// The chart cards that took the farm map's place. Hand-drawn SVG, animated with motion.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { animate, AnimatePresence, m, useInView, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { ArrowLeftRight, Droplets, Waves } from "lucide-react";
import { Badge } from "../native-kit/kit/badge";
import { Button } from "../native-kit/kit/button";
import { Card } from "../native-kit/kit/card";
import { NumberTicker } from "../native-kit/kit/number-ticker";
import { SegmentedControl } from "../native-kit/kit/segmented-control";
import { cn } from "../native-kit/kit/utils";
import {
  barHeights, GROWTH, HEAT, heatLevel, linePath, MIX, PLAN, pointAt, radarPoints, rankBy, TIDE, WATER, YIELD,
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
export function Reveal({ i = 0, className, children, label }: { i?: number; className?: string; children: ReactNode; label?: string }) {
  return (
    <m.section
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

/* ---------- Biomass: area chart, this season against last ---------- */

export function GrowthChart({ i }: { i: number }) {
  const [box, w] = useWidth<HTMLDivElement>();
  const inView = useInView(box, { once: true, amount: 0.3 });
  const still = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const h = 190;
  const all = [...GROWTH.now, ...GROWTH.last];
  const domain: [number, number] = [Math.min(...all) - 2, Math.max(...all) + 1];
  const now = linePath(GROWTH.now, { w, h }, 14, domain);
  const last = linePath(GROWTH.last, { w, h }, 14, domain);
  const at = hover ?? GROWTH.now.length - 1;
  const p = now.points[at];
  const q = last.points[at];
  const gain = GROWTH.now[GROWTH.now.length - 1] - GROWTH.now[0];

  function pick(clientX: number) {
    const r = box.current?.getBoundingClientRect();
    if (!r || !w) return;
    const k = Math.round(((clientX - r.left) / r.width) * (GROWTH.now.length - 1));
    setHover(Math.min(GROWTH.now.length - 1, Math.max(0, k)));
  }

  return (
    <Reveal i={i} label="Biomass" className="tw-c-growth">
      <Head title="Biomass on the lines" sub={`Tonnes, last 12 weeks · up ${gain.toFixed(1)} t`}>
        <div className="flex items-center gap-3 text-[12px] text-muted-foreground">
          <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 rounded bg-primary" />This season</span>
          <span className="flex items-center gap-1.5"><i className="h-0 w-4 border-t border-dashed border-current" />Last season</span>
        </div>
      </Head>
      <div
        ref={box}
        className="relative mt-auto h-[190px] touch-pan-y"
        onPointerMove={e => pick(e.clientX)}
        onPointerDown={e => pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={`Biomass rose from ${GROWTH.now[0]} to ${GROWTH.now[GROWTH.now.length - 1]} tonnes over 12 weeks; last season ended at ${GROWTH.last[GROWTH.last.length - 1]}.`}
      >
        {w > 0 && (
          <svg width={w} height={h} className="absolute inset-0 overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="tw-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--primary)" stopOpacity="0.35" />
                <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75].map(t => (
              <line key={t} x1="0" x2={w} y1={h * t} y2={h * t} stroke="rgb(255 255 255 / 0.06)" />
            ))}
            <m.path
              d={now.area} fill="url(#tw-area)"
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
                {hover === null && <circle cx={p.x} cy={p.y} r="5" className="tw-ping-svg" fill="none" stroke="var(--primary)" strokeWidth="2" />}
              </m.g>
            )}
          </svg>
        )}
        {p && (
          <m.div
            className="tw-tip"
            style={{ left: Math.min(Math.max(p.x, 70), w - 70), top: Math.max(p.y - 46, -6) }}
            initial={still ? false : { opacity: 0, y: 6 }} animate={inView ? { opacity: 1, y: 0 } : undefined}
            transition={{ delay: 1.6 }}
          >
            <b>{GROWTH.weeks[at]}</b> · {GROWTH.now[at].toFixed(1)} t
            <span className="text-[var(--tw-teal)]"> +{(GROWTH.now[at] - GROWTH.last[at]).toFixed(1)}</span>
          </m.div>
        )}
      </div>
      <div className="mt-2 flex justify-between text-[12px] text-muted-foreground" aria-hidden="true">
        {GROWTH.weeks.filter((_, k) => k % 3 === 0 || k === GROWTH.weeks.length - 1).map(wk => <span key={wk}>{wk}</span>)}
      </div>
    </Reveal>
  );
}

/* ---------- Water quality: radar ---------- */

export function WaterRadar({ i }: { i: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const still = useReducedMotion();
  const t = useMotionValue(still ? 1 : 0);
  const c = { x: 120, y: 112 };
  const r = 74;
  const pts = useTransform(t, v => radarPoints(WATER.map(w => w.value * v), r, c).map(p => `${p.x},${p.y}`).join(" "));
  const [on, setOn] = useState<number | null>(null);

  useEffect(() => {
    if (!inView || still) return;
    const ctl = animate(t, 1, { duration: 1.3, ease: EASE, delay: 0.25 });
    return () => ctl.stop();
  }, [inView, still, t]);

  const ring = (s: number) => radarPoints(WATER.map(() => s), r, c).map(p => `${p.x},${p.y}`).join(" ");
  const corners = radarPoints(WATER.map(w => w.value), r, c);
  const tips = radarPoints(WATER.map(() => 1.28), r, c);
  const score = Math.round((WATER.reduce((a, w) => a + w.value, 0) / WATER.length) * 100);

  return (
    <Reveal i={i} label="Water quality" className="tw-c-radar">
      <Head title="Water quality" sub="Probe B against the kelp's ideal band">
        <Badge variant="soft" size="sm"><Droplets className="size-3" /> <NumberTicker value={score} suffix="% fit" /></Badge>
      </Head>
      <svg ref={ref} viewBox="0 0 240 224" className="mx-auto mt-auto w-full max-w-[300px] overflow-visible" role="img"
        aria-label={WATER.map(w => `${w.axis} ${w.read}`).join(", ")}>
        {[0.25, 0.5, 0.75, 1].map(s => (
          <polygon key={s} points={ring(s)} fill={s === 1 ? "rgb(255 255 255 / 0.02)" : "none"} stroke="rgb(255 255 255 / 0.09)" />
        ))}
        {radarPoints(WATER.map(() => 1), r, c).map((p, k) => (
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
            <text x={p.x} y={p.y - 2} textAnchor="middle" fontSize="11" fill={on === k ? "var(--foreground)" : "var(--muted-foreground)"}>{WATER[k].axis}</text>
            <text x={p.x} y={p.y + 11} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="var(--foreground)">{WATER[k].read}</text>
          </g>
        ))}
      </svg>
    </Reveal>
  );
}

/* ---------- Growth by block and day: heatmap ---------- */

const SHADES = [10, 26, 46, 70, 96];

export function GrowthHeat({ i }: { i: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const still = useReducedMotion();
  const flat = HEAT.values.flat();
  const min = Math.min(...flat);
  const max = Math.max(...flat);
  return (
    <Reveal i={i} label="Daily growth" className="tw-c-heat">
      <Head title="Daily growth" sub="% a day, by line block this week" />
      <div ref={ref} className="tw-heat mt-auto" role="table" aria-label="Daily growth by block and day">
        <div role="row" className="contents">
          <span role="columnheader" aria-label="Block" />
          {HEAT.days.map(d => <span key={d} role="columnheader" aria-label={d} className="tw-heat-h">{d.slice(0, 2)}</span>)}
        </div>
        {HEAT.rows.map((row, ri) => (
          <div key={row} role="row" className="contents">
            <span role="rowheader" className="tw-heat-r">{row.replace("Block ", "")}</span>
            {HEAT.values[ri].map((v, ci) => (
              <m.span
                key={ci} role="cell" title={`${row}, ${HEAT.days[ci]}: ${v}%`} aria-label={`${HEAT.days[ci]} ${v}%`}
                className="tw-heat-c"
                style={{ background: `color-mix(in srgb, var(--tw-teal) ${SHADES[heatLevel(v, min, max)]}%, rgb(255 255 255 / 0.03))` }}
                initial={still ? false : { opacity: 0, scale: 0.4 }}
                animate={inView ? { opacity: 1, scale: 1 } : undefined}
                transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.2 + (ri + ci) * 0.045 }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[12px] text-muted-foreground" aria-hidden="true">
        Slower
        {SHADES.map(s => <i key={s} className="size-2.5 rounded-[3px]" style={{ background: `color-mix(in srgb, var(--tw-teal) ${s}%, rgb(255 255 255 / 0.03))` }} />)}
        Faster
      </div>
    </Reveal>
  );
}

/* ---------- Yield by line: ranked bars ---------- */

export function YieldRank({ i }: { i: number }) {
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const still = useReducedMotion();
  const rows = rankBy(YIELD, y => y.kg);
  return (
    <Reveal i={i} label="Top lines" className="tw-c-rank">
      <Head title="Top lines" sub="Yield so far, kg a metre" />
      <ol ref={ref} className="mt-auto grid gap-3">
        {rows.map(({ item, width }, k) => (
          <li key={item.line} className="grid grid-cols-[4.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
            <span className="text-muted-foreground">{item.line}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
              <m.span
                className={cn("block h-full rounded-full", k === 0 ? "bg-gradient" : "bg-[color-mix(in_srgb,var(--tw-teal)_55%,transparent)]")}
                initial={still ? false : { width: "0%" }}
                animate={inView ? { width: `${width}%` } : undefined}
                style={still ? { width: `${width}%` } : undefined}
                transition={{ type: "spring", stiffness: 90, damping: 18, delay: 0.25 + k * 0.1 }}
              />
            </span>
            <span className="text-right font-medium">{inView ? <NumberTicker value={item.kg} decimals={1} /> : item.kg.toFixed(1)}</span>
          </li>
        ))}
      </ol>
    </Reveal>
  );
}

/* ---------- Tide today: wave with a moving now marker ---------- */

export function TideToday({ i }: { i: number }) {
  const [box, w] = useWidth<HTMLDivElement>();
  const inView = useInView(box, { once: true, amount: 0.4 });
  const still = useReducedMotion();
  const h = 96;
  const curve = linePath(TIDE.heights, { w, h }, 10);
  const t = useMotionValue(still ? TIDE.nowAt : 0);
  const cx = useTransform(t, v => pointAt(curve.points, v).x);
  const cy = useTransform(t, v => pointAt(curve.points, v).y);
  const clip = useTransform(t, v => v * w);
  const end = pointAt(curve.points, TIDE.nowAt);
  const metres = (() => {
    const k = TIDE.nowAt * (TIDE.heights.length - 1);
    const a = Math.floor(k);
    const b = Math.min(a + 1, TIDE.heights.length - 1);
    return TIDE.heights[a] + (TIDE.heights[b] - TIDE.heights[a]) * (k - a);
  })();

  useEffect(() => {
    if (!inView || still || !w) return;
    const ctl = animate(t, TIDE.nowAt, { duration: 1.8, ease: EASE, delay: 0.3 });
    return () => ctl.stop();
  }, [inView, still, t, w]);

  return (
    <Reveal i={i} label="Tide today" className="tw-c-tide">
      <Head title="Tide today" sub={`${metres.toFixed(1)} m now, rising`}>
        <Badge variant="outline" size="sm"><Waves className="size-3" /> {TIDE.next}</Badge>
      </Head>
      <div ref={box} className="relative mt-auto h-[96px]" role="img" aria-label={`Tide at ${metres.toFixed(1)} metres and rising; ${TIDE.next}.`}>
        {w > 0 && (
          <svg width={w} height={h} className="absolute inset-0 overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="tw-tide" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--tw-sea)" stopOpacity="0.45" />
                <stop offset="1" stopColor="var(--tw-sea)" stopOpacity="0" />
              </linearGradient>
              <clipPath id="tw-tide-past"><m.rect x="0" y="-10" height={h + 20} width={clip} /></clipPath>
            </defs>
            <path d={curve.line} fill="none" stroke="rgb(255 255 255 / 0.16)" strokeWidth="2" strokeDasharray="3 5" />
            <g clipPath="url(#tw-tide-past)">
              <path d={curve.area} fill="url(#tw-tide)" />
              <path d={curve.line} fill="none" stroke="var(--tw-sea)" strokeWidth="2.5" strokeLinecap="round" />
            </g>
            <m.line x1={cx} x2={cx} y1={0} y2={h} stroke="rgb(255 255 255 / 0.2)" />
            <m.circle cx={cx} cy={cy} r="5.5" fill="var(--tw-sea)" stroke="var(--background)" strokeWidth="2" />
          </svg>
        )}
        {w > 0 && (
          <m.div
            className="tw-tip" style={{ left: Math.min(Math.max(end.x, 44), w - 44), top: end.y - 40 }}
            initial={still ? false : { opacity: 0, y: 6 }} animate={inView ? { opacity: 1, y: 0 } : undefined} transition={{ delay: 2 }}
          >
            Now · {metres.toFixed(1)} m
          </m.div>
        )}
      </div>
      <div className="mt-2 flex justify-between text-[12px] text-muted-foreground" aria-hidden="true">
        {TIDE.labels.map(l => <span key={l}>{l}:00</span>)}
      </div>
    </Reveal>
  );
}

/* ---------- Species mix: concentric rings ---------- */

export function MixRings({ i }: { i: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const still = useReducedMotion();
  const radii = [44, 34, 24];
  return (
    <Reveal i={i} label="Species mix" className="tw-c-mix">
      <Head title="Species mix" sub="Landed this season, by weight" />
      <div className="mt-auto flex items-center gap-5">
        <div className="relative size-[140px] shrink-0">
          <svg ref={ref} viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
            {MIX.items.map((it, k) => (
              <g key={it.name}>
                <circle cx="50" cy="50" r={radii[k]} fill="none" stroke="rgb(255 255 255 / 0.06)" strokeWidth="7" />
                <m.circle
                  cx="50" cy="50" r={radii[k]} fill="none" stroke={it.color} strokeWidth="7" strokeLinecap="round"
                  initial={still ? false : { pathLength: 0 }}
                  animate={inView ? { pathLength: it.share / 100 } : undefined}
                  style={still ? { pathLength: it.share / 100 } : undefined}
                  transition={{ duration: 1.4, ease: EASE, delay: 0.25 + k * 0.18 }}
                />
              </g>
            ))}
          </svg>
          <div className="absolute inset-0 grid place-content-center text-center leading-tight">
            <span className="text-base font-semibold"><NumberTicker value={MIX.total} decimals={1} />t</span>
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

/* ---------- Harvest plan: bars with a hover pill ---------- */

export function PlanBars({ i }: { i: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const still = useReducedMotion();
  const [span, setSpan] = useState("12");
  const [on, setOn] = useState<number>(PLAN.now);
  const n = Number(span);
  const tonnes = PLAN.tonnes.slice(0, n);
  const heights = barHeights(tonnes, 4);
  const peak = Math.max(...tonnes);
  const pick = Math.min(on, n - 1);

  return (
    <Reveal i={i} label="Harvest plan" className="tw-c-plan">
      <Head title="Harvest plan" sub={`Tonnes a month, peak ${peak.toFixed(1)} t`}>
        <div className="flex items-center gap-2">
          <SegmentedControl
            variant="glass" size="sm" value={span} onValueChange={setSpan} aria-label="How far ahead"
            options={[{ value: "6", label: "6 mo" }, { value: "12", label: "12 mo" }]}
          />
          <Button variant="glass" size="icon-sm" aria-label="Compare with last season"><ArrowLeftRight className="size-4" /></Button>
        </div>
      </Head>
      <div ref={ref} className="tw-bars mt-auto" role="group" aria-label="Planned harvest by month" onPointerLeave={() => setOn(PLAN.now)}>
        {tonnes.map((v, k) => (
          <button
            key={PLAN.months[k]} type="button" className="tw-bar"
            data-on={k === pick ? "" : undefined} data-now={k === PLAN.now ? "" : undefined}
            onPointerEnter={() => setOn(k)} onFocus={() => setOn(k)}
            aria-label={`${PLAN.months[k]}: ${v} tonnes`}
          >
            <span className="tw-bar-track">
              <AnimatePresence>
                {k === pick && (
                  <m.b
                    key="tip" className="tw-tip tw-tip-bar"
                    style={{ bottom: `calc(${heights[k] * 0.86}% + 8px)` }}
                    initial={{ opacity: 0, y: 6, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.18 }}
                  >
                    {PLAN.months[k]} · {v} t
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
            <span className="tw-bar-m">{PLAN.months[k]}</span>
          </button>
        ))}
      </div>
    </Reveal>
  );
}
