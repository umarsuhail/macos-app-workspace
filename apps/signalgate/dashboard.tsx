"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, LazyMotion, domAnimation, m, MotionConfig, useInView, useReducedMotion } from "motion/react";
import {
  Activity, ArrowUpRight, Bell, Boxes, Check, ChartColumn, EllipsisVertical, Gauge, Handshake, KeyRound,
  LayoutGrid, MessageSquare, PhoneCall, RotateCcw, Search, Timer,
} from "lucide-react";
import { Aurora } from "../native-kit/kit/aurora";
import { Avatar } from "../native-kit/kit/avatar";
import { Badge } from "../native-kit/kit/badge";
import { Button } from "../native-kit/kit/button";
import { Input } from "../native-kit/kit/input";
import { NumberTicker } from "../native-kit/kit/number-ticker";
import { Sparkline } from "../native-kit/kit/stat";
import { cn } from "../native-kit/kit/utils";
import { gaugeArc, INCOMING, MESSAGES, OVERVIEW, TASK } from "./model";
import {
  CallsChart, EndpointRank, HealthRadar, MixRings, PlanBars, Reveal, ServiceCards, TrafficHeat, TrafficToday,
} from "./charts";

/** True a frame after mount, so CSS transitions run from their empty state. */
function useReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  return ready;
}

const NAV = [
  { label: "Overview", icon: LayoutGrid },
  { label: "Services", icon: Boxes },
  { label: "Partners", icon: Handshake },
  { label: "API keys", icon: KeyRound },
  { label: "Messages", icon: MessageSquare },
  { label: "Reports", icon: ChartColumn },
];

function Mark() {
  return (
    <span className="grid size-9 place-items-center rounded-xl bg-gradient text-gradient-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.35)]">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M12 12v9" />
        <circle cx="12" cy="10" r="2" />
        <path d="M8.5 6.5a5 5 0 0 0 0 7" />
        <path d="M15.5 6.5a5 5 0 0 1 0 7" />
        <path d="M5.6 3.6a9 9 0 0 0 0 12.8" />
        <path d="M18.4 3.6a9 9 0 0 1 0 12.8" />
      </svg>
    </span>
  );
}

function TopBar() {
  return (
    <header className="sg-top sg-in flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2.5">
        <Mark />
        <div className="leading-tight">
          <div className="text-lg font-semibold tracking-tight">Signalgate</div>
          <div className="text-[13px] text-muted-foreground">Telecom API platform · sample data</div>
        </div>
      </div>
      <div className="order-3 w-full @2xl:order-none @2xl:ml-4 @2xl:w-auto @2xl:max-w-sm @2xl:flex-1">
        <Input
          id="sg-search"
          variant="glass"
          className="rounded-full"
          containerClassName="rounded-full"
          placeholder="Search services, endpoints, partners…"
          aria-label="Search"
          startIcon={<Search className="size-4" />}
        />
      </div>
      <div className="ml-auto flex items-center gap-2">
        <Button variant="glass" size="icon" pill aria-label="Alerts, 2 new" className="relative">
          <Bell className="size-4" />
          <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-primary ring-2 ring-background" />
        </Button>
        <div className="material-glass surface flex items-center gap-2.5 rounded-full border py-1 pl-1 pr-4">
          <Avatar fallback="Noor Aziz" size={34} ring="gradient" />
          <div className="leading-tight">
            <div className="text-sm font-medium">Noor A.</div>
            <div className="text-[12px] text-muted-foreground">Platform lead</div>
          </div>
        </div>
      </div>
    </header>
  );
}

function Rail() {
  const [on, setOn] = useState("Overview");
  return (
    <nav aria-label="Main" className="sg-rail material-glass surface border">
      {NAV.map(({ label, icon: Icon }, k) => (
        <span key={label} className="contents">
          {k === NAV.length - 1 ? <span className="sg-rail-gap" /> : null}
          <button
            type="button"
            aria-label={label}
            title={label}
            aria-current={on === label ? "page" : undefined}
            onClick={() => setOn(label)}
            className="sg-rail-item"
          >
            <Icon className="size-[18px] shrink-0" />
            <span className="sg-rail-text">{label}</span>
          </button>
        </span>
      ))}
    </nav>
  );
}

function SemiGauge({ value, ready }: { value: number; ready: boolean }) {
  const r = 46;
  const g = gaugeArc(ready ? value / 100 : 0, r);
  const ticks = Array.from({ length: 31 }, (_, i) => (Math.PI * i) / 30);
  return (
    <svg viewBox="0 0 120 70" className="mx-auto mt-auto w-full max-w-[150px]" aria-hidden="true">
      {ticks.map((a, i) => (
        <line
          key={i}
          x1={60 - Math.cos(a) * 54} y1={62 - Math.sin(a) * 54}
          x2={60 - Math.cos(a) * (i % 5 ? 57 : 59)} y2={62 - Math.sin(a) * (i % 5 ? 57 : 59)}
          stroke="currentColor" strokeWidth="1" opacity={i / 30 <= value / 100 ? 0.55 : 0.2}
        />
      ))}
      <path d={`M${60 - r} 62 A ${r} ${r} 0 0 1 ${60 + r} 62`} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="8" strokeLinecap="round" />
      <path
        className="sg-ring"
        d={`M${60 - r} 62 A ${r} ${r} 0 0 1 ${60 + r} 62`}
        fill="none" stroke="var(--primary)" strokeWidth="8" strokeLinecap="round"
        strokeDasharray={`${g.filled} ${g.total}`}
      />
    </svg>
  );
}

function Overview({ ready }: { ready: boolean }) {
  const { calls, endpoints, latency, success } = OVERVIEW;
  return (
    <Reveal i={1} label="Platform overview">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Platform overview</h2>
          <p className="text-[13px] text-muted-foreground">Live from 4 services and 20 endpoints</p>
        </div>
        <Button variant="glass" size="icon-sm" aria-label="Open the full overview"><ArrowUpRight className="size-4" /></Button>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="sg-tile">
          <div className="flex items-center justify-between"><span className="sg-label">API calls today</span><PhoneCall className="size-4 text-muted-foreground" /></div>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="sg-big"><NumberTicker value={calls.value} decimals={1} /><small>{calls.unit}</small></span>
            <Badge variant="soft" size="sm">{calls.status}</Badge>
          </div>
          <Sparkline data={calls.trend} tone="primary" className="mt-auto h-9" />
        </div>
        <div className="sg-tile">
          <div className="flex items-center justify-between"><span className="sg-label">Endpoints in target</span><Activity className="size-4 text-muted-foreground" /></div>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="sg-big"><NumberTicker value={endpoints.value} /><small>/ {endpoints.of}</small></span>
            <Badge variant="outline" size="sm" className="border-[var(--sg-amber)]/40 text-[var(--sg-amber)]">{endpoints.status}</Badge>
          </div>
          <div className="sg-lines" aria-label="20 endpoints, two slower than target">
            {Array.from({ length: endpoints.of }, (_, i) => (
              <span key={i} style={{ ["--i" as string]: i }} data-low={endpoints.slow.includes(i) ? "" : undefined} />
            ))}
          </div>
        </div>
        <div className="sg-tile">
          <div className="flex items-center justify-between"><span className="sg-label">p95 latency</span><Timer className="size-4 text-muted-foreground" /></div>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="sg-big"><NumberTicker value={latency.value} /><small>{latency.unit}</small></span>
            <Badge variant="soft" size="sm">{latency.status}</Badge>
          </div>
          <div className="sg-dots" style={{ ["--fill" as string]: "58%" }} />
        </div>
        <div className="sg-tile">
          <div className="flex items-center justify-between"><span className="sg-label">{success.label}</span><Gauge className="size-4 text-muted-foreground" /></div>
          <SemiGauge value={success.value} ready={ready} />
          <div className="-mt-7 text-center">
            <span className="sg-big"><NumberTicker value={success.value} /><small>%</small></span>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

function TaskCard() {
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const still = useReducedMotion();
  const [done, setDone] = useState(TASK.done);
  const [boot, setBoot] = useState(true);
  const all = TASK.steps.length;
  const finished = done === all;
  const pct = Math.round((done / all) * 100);

  useEffect(() => {
    if (!inView) return;
    const id = setTimeout(() => setBoot(false), 1800);
    return () => clearTimeout(id);
  }, [inView]);

  return (
    <Reveal i={2} label="Current task">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-muted-foreground">Task {TASK.code}</div>
          <div className="truncate text-lg font-medium">{TASK.title}</div>
        </div>
        <div className="flex items-center gap-2">
          <Avatar fallback={TASK.lead.name} size={34} />
          <div className="hidden leading-tight @md:block">
            <div className="text-[12px] text-muted-foreground">{TASK.lead.role}</div>
            <div className="text-sm font-medium">{TASK.lead.name}</div>
          </div>
        </div>
        <Button variant="glass" size="icon-sm" aria-label="Task options"><EllipsisVertical className="size-4" /></Button>
      </div>
      <div className="mt-4 mb-2 flex items-center justify-between text-[13px] text-muted-foreground" aria-live="polite">
        <span>{finished ? `All ${all} steps done` : `Steps ${done}/${all} · ${TASK.steps[done]} next`}</span>
        <span className="text-foreground">{inView ? <NumberTicker value={pct} suffix="%" /> : "0%"}</span>
      </div>
      <ol ref={ref} className="grid grid-cols-4 gap-1.5" aria-label="Task steps">
        {TASK.steps.map((st, k) => (
          <li key={st} className="sg-seg" title={st}>
            <m.i
              initial={still ? false : { scaleX: 0 }}
              animate={{ scaleX: inView && k < done ? 1 : 0 }}
              transition={{ type: "spring", stiffness: 140, damping: 20, delay: boot ? 0.4 + k * 0.25 : 0 }}
            />
            <span className="sr-only">{st}{k < done ? ", done" : ""}</span>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex items-center justify-between gap-2">
        <AnimatePresence mode="wait" initial={false}>
          <m.span
            key={finished ? "landed" : "out"}
            className="text-[13px] text-muted-foreground"
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}
          >
            {finished ? <Badge variant="soft" size="sm"><Check className="size-3" /> {TASK.finished}</Badge> : TASK.waiting}
          </m.span>
        </AnimatePresence>
        {finished ? (
          <Button variant="ghost" size="sm" onClick={() => setDone(TASK.done)}><RotateCcw className="size-3.5" /> Undo</Button>
        ) : (
          <m.span whileTap={{ scale: 0.96 }}>
            <Button size="sm" pill onClick={() => setDone(all)}>{TASK.action}</Button>
          </m.span>
        )}
      </div>
    </Reveal>
  );
}

function Messages() {
  const ref = useRef<HTMLUListElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    if (!inView) return;
    const id = setTimeout(() => setFresh(true), 3200);
    return () => clearTimeout(id);
  }, [inView]);

  const list = fresh ? [{ ...INCOMING, isNew: true }, ...MESSAGES.map(x => ({ ...x, isNew: false }))] : MESSAGES.map(x => ({ ...x, isNew: false }));

  return (
    <Reveal i={3} label="Team messages">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight">Team messages</h2>
        <Button variant="link" size="sm" className="h-auto px-0 text-muted-foreground">View all</Button>
      </div>
      <ul ref={ref} className="grid" aria-live="polite">
        <AnimatePresence initial={false}>
          {list.map(msg => (
            <m.li
              key={msg.name + msg.time}
              initial={{ opacity: 0, height: 0, y: -10 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              transition={{ type: "spring", stiffness: 200, damping: 24 }}
              className="overflow-hidden"
            >
              <div className={cn("mb-1 flex gap-3 rounded-lg p-2 hover:bg-white/[0.04]", msg.isNew && "sg-new")}>
                <Avatar fallback={msg.name} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium">{msg.name}</span>
                    <span className={cn("text-[12px]", msg.isNew ? "font-medium text-primary" : "text-muted-foreground")}>{msg.time}</span>
                  </div>
                  <p className="text-[13px] text-muted-foreground">{msg.text}</p>
                </div>
              </div>
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
    </Reveal>
  );
}

export function Dashboard() {
  const ready = useReady();

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <div className="nk-root sg" data-theme="borealis" data-material="glass">
          <m.div
            className="sg-frame"
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <Aurora className="sg-aurora" intensity="subtle" />
            <TopBar />
            <Rail />
            <main className="sg-charts" aria-label="Charts">
              <ServiceCards i={0} />
              <CallsChart i={4} />
              <HealthRadar i={5} />
              <TrafficHeat i={6} />
              <EndpointRank i={7} />
              <TrafficToday i={8} />
              <MixRings i={9} />
              <PlanBars i={10} />
            </main>
            <aside className="sg-side" aria-label="Platform status">
              <Overview ready={ready} />
              <TaskCard />
              <Messages />
            </aside>
          </m.div>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
