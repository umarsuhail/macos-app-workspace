"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LazyMotion, domAnimation, m, MotionConfig, useInView, useReducedMotion } from "motion/react";
import {
  Activity, ArrowUpRight, Bell, Boxes, Check, ChartColumn, CircleAlert, EllipsisVertical, Gauge, Handshake, KeyRound,
  LayoutGrid, MessageSquare, PhoneCall, RotateCcw, Search, Timer, TriangleAlert,
} from "lucide-react";
import { Aurora } from "../native-kit/kit/aurora";
import { Avatar } from "../native-kit/kit/avatar";
import { Badge } from "../native-kit/kit/badge";
import { Button } from "../native-kit/kit/button";
import { Input } from "../native-kit/kit/input";
import { Popover, PopoverContent, PopoverTrigger } from "../native-kit/kit/popover";
import { NumberTicker } from "../native-kit/kit/number-ticker";
import { Sparkline } from "../native-kit/kit/stat";
import { cn } from "../native-kit/kit/utils";
import { alertsFor, gaugeArc, HEALTH, INCOMING, MESSAGES, OVERVIEW, searchDashboard, SERVICES, TASK, type SearchHit } from "./model";
import {
  CallsChart, EndpointRank, ErrorBudgets, HealthRadar, MixRings, PlanBars, Reveal, ServiceCards, TrafficHeat, TrafficToday,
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

/** Scrolls a card into view and flashes it, for search results and alerts. */
function showCard(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  el.classList.remove("sg-flash");
  void el.offsetWidth;
  el.classList.add("sg-flash");
}

function SearchBox() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const hits = useMemo(() => searchDashboard(query), [query]);
  const index = Math.min(active, Math.max(0, hits.length - 1));

  // "/" puts the cursor in the search, as in most dashboards, unless you're typing somewhere.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey) return;
      const owner = root.current?.closest(".window");
      if (owner && !owner.classList.contains("window-focused")) return;
      if ((event.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function choose(hit: SearchHit) {
    showCard(hit.target);
    setOpen(false);
    setQuery("");
    input.current?.blur();
  }

  return (
    <div ref={root} className="relative" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <Input
        ref={input}
        id="sg-search"
        variant="glass"
        className="rounded-full"
        containerClassName="rounded-full"
        placeholder="Search services, endpoints, signals…  /"
        aria-label="Search"
        role="combobox"
        aria-expanded={open && !!query.trim()}
        aria-controls="sg-search-results"
        aria-activedescendant={open && hits.length ? `sg-hit-${index}` : undefined}
        startIcon={<Search className="size-4" />}
        value={query}
        onChange={e => { setQuery(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={e => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive(Math.min(index + 1, hits.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive(Math.max(index - 1, 0)); }
          else if (e.key === "Enter" && hits[index]) { e.preventDefault(); choose(hits[index]); }
          else if (e.key === "Escape") { setQuery(""); setOpen(false); }
        }}
      />
      {open && query.trim() ? (
        <ul id="sg-search-results" role="listbox" aria-label="Search results" className="material-glass surface absolute inset-x-0 top-full z-50 mt-2 max-h-80 overflow-auto rounded-2xl border p-1.5 shadow-xl">
          {hits.length ? hits.map((hit, k) => (
            <li
              key={hit.kind + hit.label}
              id={`sg-hit-${k}`}
              role="option"
              aria-selected={k === index}
              tabIndex={-1}
              onMouseEnter={() => setActive(k)}
              onMouseDown={e => e.preventDefault()}
              onClick={() => choose(hit)}
              className={cn("flex cursor-default items-center gap-3 rounded-xl px-3 py-2", k === index && "bg-white/[0.07]")}
            >
              <span className="w-16 shrink-0 text-[11px] uppercase tracking-wider text-muted-foreground">{hit.kind}</span>
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-sm", hit.kind === "Endpoint" && "font-mono text-[13px]")}>{hit.label}</span>
                <span className="block truncate text-[12px] text-muted-foreground">{hit.detail}</span>
              </span>
            </li>
          )) : <li className="px-3 py-2 text-sm text-muted-foreground">Nothing matches &ldquo;{query.trim()}&rdquo;.</li>}
        </ul>
      ) : null}
    </div>
  );
}

function Alerts() {
  const alerts = useMemo(() => alertsFor(SERVICES, HEALTH, OVERVIEW.endpoints), []);
  const [seen, setSeen] = useState(false);
  const [open, setOpen] = useState(false);
  const unread = seen ? 0 : alerts.length;
  return (
    <Popover open={open} onOpenChange={next => { setOpen(next); if (next) setSeen(true); }}>
      <PopoverTrigger
        aria-label={unread ? `Alerts, ${unread} new` : `Alerts, ${alerts.length}`}
        className="material-glass surface relative grid size-10 place-items-center rounded-full border"
      >
        <Bell className="size-4" />
        {unread ? <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">{unread}</span> : null}
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" className="w-[min(22rem,calc(100vw-2rem))] p-2">
        <div className="flex items-center justify-between px-2 py-1">
          <span className="text-sm font-semibold">Alerts</span>
          <span className="text-[12px] text-muted-foreground">Against the platform&apos;s targets</span>
        </div>
        {alerts.length ? (
          <ul className="grid">
            {alerts.map(a => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => { setOpen(false); showCard(a.target); }}
                  className="flex w-full items-start gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/[0.06]"
                >
                  {a.severity === "critical"
                    ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-[#f87171]" aria-label="Critical" />
                    : <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[var(--sg-amber)]" aria-label="Warning" />}
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{a.title}</span>
                    <span className="block text-[12px] text-muted-foreground">{a.detail}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="px-2 py-3 text-sm text-muted-foreground">Everything is within target.</p>}
      </PopoverContent>
    </Popover>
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
        <SearchBox />
      </div>
      <div className="ml-auto flex items-center gap-2">
        <Alerts />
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
    <Reveal i={1} label="Platform overview" id="sg-overview">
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
              <ErrorBudgets i={11} />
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
