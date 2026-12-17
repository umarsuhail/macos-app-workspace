"use client";
import { useEffect, useState } from "react";
import {
  Activity, ArrowLeftRight, ArrowUpRight, Bell, ChartColumn, EllipsisVertical, Gauge, LayoutGrid,
  Map as MapIcon, MessageSquare, Package, Search, Thermometer, Users, Waves,
} from "lucide-react";
import { Avatar } from "../native-kit/kit/avatar";
import { Badge } from "../native-kit/kit/badge";
import { Button } from "../native-kit/kit/button";
import { Card } from "../native-kit/kit/card";
import { Input } from "../native-kit/kit/input";
import { NumberTicker } from "../native-kit/kit/number-ticker";
import { SegmentedControl } from "../native-kit/kit/segmented-control";
import { Sparkline } from "../native-kit/kit/stat";
import { cn } from "../native-kit/kit/utils";
import {
  barHeights, donutSegments, gaugeArc, LAYERS, MESSAGES, MIX, OVERVIEW, PLAN, TASK, type Layer,
} from "./model";
import { Scene } from "./scene";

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
  { label: "Farm map", icon: MapIcon },
  { label: "Lines", icon: Waves },
  { label: "Crew", icon: Users },
  { label: "Messages", icon: MessageSquare },
  { label: "Reports", icon: ChartColumn },
];

function Mark() {
  return (
    <span className="grid size-9 place-items-center rounded-xl bg-gradient text-gradient-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.35)]">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M12 21V9" />
        <path d="M12 13c-4-1-6-4-6-8 3 0 6 2 6 6" />
        <path d="M12 10c3-1 5-3 5-7-3 0-5 2-5 5" />
        <path d="M5 21c2-1 4-1 7 0s5 1 7 0" />
      </svg>
    </span>
  );
}

function TopBar() {
  return (
    <header className="tw-top tw-in flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2.5">
        <Mark />
        <div className="leading-tight">
          <div className="text-lg font-semibold tracking-tight">Tidewell</div>
          <div className="text-[13px] text-muted-foreground">Kelp farm OS · sample data</div>
        </div>
      </div>
      <div className="order-3 w-full @2xl:order-none @2xl:ml-4 @2xl:w-auto @2xl:max-w-sm @2xl:flex-1">
        <Input
          id="tw-search"
          variant="glass"
          className="rounded-full"
          containerClassName="rounded-full"
          placeholder="Search lines, buoys, crew…"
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
            <div className="text-[12px] text-muted-foreground">Farm lead</div>
          </div>
        </div>
      </div>
    </header>
  );
}

function Rail() {
  const [on, setOn] = useState("Overview");
  return (
    <nav aria-label="Main" className="tw-rail material-glass surface border">
      {NAV.map(({ label, icon: Icon }, k) => (
        <span key={label} className="contents">
          {k === NAV.length - 1 ? <span className="tw-rail-gap" /> : null}
          <Button
            variant="ghost"
            size="icon"
            pill
            aria-label={label}
            title={label}
            aria-current={on === label ? "page" : undefined}
            onClick={() => setOn(label)}
            className={cn("size-11", on === label && "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary")}
          >
            <Icon className="size-[18px]" />
          </Button>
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
        className="tw-ring"
        d={`M${60 - r} 62 A ${r} ${r} 0 0 1 ${60 + r} 62`}
        fill="none" stroke="var(--primary)" strokeWidth="8" strokeLinecap="round"
        strokeDasharray={`${g.filled} ${g.total}`}
      />
    </svg>
  );
}

function Overview({ ready }: { ready: boolean }) {
  const { biomass, lines, sea, vigour } = OVERVIEW;
  return (
    <Card className="tw-in p-4" style={{ ["--i" as string]: 1 }}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Farm overview</h2>
          <p className="text-[13px] text-muted-foreground">Live from 20 lines and 3 probes</p>
        </div>
        <Button variant="glass" size="icon-sm" aria-label="Open the full overview"><ArrowUpRight className="size-4" /></Button>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="tw-tile">
          <div className="flex items-center justify-between"><span className="tw-label">Biomass on lines</span><Package className="size-4 text-muted-foreground" /></div>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="tw-big"><NumberTicker value={biomass.value} decimals={1} /><small>{biomass.unit}</small></span>
            <Badge variant="soft" size="sm">{biomass.status}</Badge>
          </div>
          <Sparkline data={biomass.trend} tone="primary" className="mt-auto h-9" />
        </div>
        <div className="tw-tile">
          <div className="flex items-center justify-between"><span className="tw-label">Lines in range</span><Activity className="size-4 text-muted-foreground" /></div>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="tw-big"><NumberTicker value={lines.value} /><small>/ {lines.of}</small></span>
            <Badge variant="outline" size="sm" className="border-[var(--tw-amber)]/40 text-[var(--tw-amber)]">{lines.status}</Badge>
          </div>
          <div className="tw-lines" aria-label="Lines 1 to 20, two below range">
            {Array.from({ length: lines.of }, (_, i) => (
              <span key={i} style={{ ["--i" as string]: i }} data-low={i === 13 || i === 17 ? "" : undefined} />
            ))}
          </div>
        </div>
        <div className="tw-tile">
          <div className="flex items-center justify-between"><span className="tw-label">Sea at 4 m</span><Thermometer className="size-4 text-muted-foreground" /></div>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="tw-big"><NumberTicker value={sea.value} decimals={1} /><small>{sea.unit}</small></span>
            <Badge variant="soft" size="sm">{sea.status}</Badge>
          </div>
          <div className="tw-dots" style={{ ["--fill" as string]: "58%" }} />
        </div>
        <div className="tw-tile">
          <div className="flex items-center justify-between"><span className="tw-label">{vigour.label}</span><Gauge className="size-4 text-muted-foreground" /></div>
          <SemiGauge value={vigour.value} ready={ready} />
          <div className="-mt-7 text-center">
            <span className="tw-big"><NumberTicker value={vigour.value} /><small>%</small></span>
          </div>
        </div>
      </div>
    </Card>
  );
}

function TaskCard({ ready }: { ready: boolean }) {
  const pct = Math.round((TASK.done / TASK.steps.length) * 100);
  return (
    <Card className="tw-in p-4" style={{ ["--i" as string]: 2 }}>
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
      <div className="mt-4 mb-2 flex items-center justify-between text-[13px] text-muted-foreground">
        <span>Steps {TASK.done}/{TASK.steps.length} · {TASK.steps[TASK.done]} next</span>
        <span className="text-foreground"><NumberTicker value={pct} suffix="%" /></span>
      </div>
      <ol className="grid grid-cols-4 gap-1.5" aria-label="Task steps">
        {TASK.steps.map((s, i) => (
          <li key={s} className="tw-seg" data-on={ready && i < TASK.done ? "" : undefined} title={s}>
            <i style={{ transitionDelay: `${0.5 + i * 0.25}s` }} />
            <span className="sr-only">{s}{i < TASK.done ? ", done" : ""}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Messages() {
  return (
    <Card className="tw-in p-4" style={{ ["--i" as string]: 3 }}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight">Crew messages</h2>
        <Button variant="link" size="sm" className="h-auto px-0 text-muted-foreground">View all</Button>
      </div>
      <ul className="grid gap-1">
        {MESSAGES.map(m => (
          <li key={m.time} className="flex gap-3 rounded-lg p-2 hover:bg-white/[0.04]">
            <Avatar fallback={m.name} size={36} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium">{m.name}</span>
                <span className="text-[12px] text-muted-foreground">{m.time}</span>
              </div>
              <p className="text-[13px] text-muted-foreground">{m.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Mix({ ready }: { ready: boolean }) {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const segs = donutSegments(MIX.items.map(i => i.share), circ, 6);
  return (
    <Card className="tw-in p-4" style={{ ["--i" as string]: 4 }}>
      <h2 className="text-lg font-semibold tracking-tight">Species mix</h2>
      <p className="text-[13px] text-muted-foreground">Landed this season, by weight</p>
      <div className="mt-3 flex items-center gap-4">
        <div className="relative size-[132px] shrink-0">
          <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
            <circle cx="50" cy="50" r={r} fill="none" stroke="rgb(255 255 255 / 0.07)" strokeWidth="9" />
            {segs.map((s, k) => (
              <circle
                key={k} className="tw-ring" cx="50" cy="50" r={r} fill="none"
                stroke={MIX.items[k].color} strokeWidth="9" strokeLinecap="round"
                strokeDasharray={`${ready ? s.length : 0} ${circ}`}
                strokeDashoffset={-s.offset}
                style={{ transitionDelay: `${0.3 + k * 0.2}s` }}
              />
            ))}
          </svg>
          <div className="absolute inset-0 grid place-content-center text-center leading-tight">
            <span className="text-xl font-semibold"><NumberTicker value={MIX.total} decimals={1} />t</span>
            <span className="text-[12px] text-muted-foreground">landed</span>
          </div>
        </div>
        <ul className="grid gap-2.5">
          {MIX.items.map(i => (
            <li key={i.name} className="flex items-start gap-2">
              <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: i.color }} />
              <span className="leading-tight">
                <span className="block text-[13px] text-muted-foreground">{i.name}</span>
                <span className="text-lg font-medium"><NumberTicker value={i.share} suffix="%" /></span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function Plan({ ready }: { ready: boolean }) {
  const [span, setSpan] = useState("12");
  const n = Number(span);
  const months = PLAN.months.slice(0, n);
  const heights = barHeights(PLAN.tonnes.slice(0, n), 4);
  const peak = Math.max(...PLAN.tonnes.slice(0, n));
  return (
    <Card className="tw-in p-4" style={{ ["--i" as string]: 5 }}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Harvest plan</h2>
          <p className="text-[13px] text-muted-foreground">Tonnes a month, peak {peak.toFixed(1)} t</p>
        </div>
        <div className="flex items-center gap-2">
          <SegmentedControl
            variant="glass" size="sm" value={span} onValueChange={setSpan} aria-label="How far ahead"
            options={[{ value: "6", label: "6 mo" }, { value: "12", label: "12 mo" }]}
          />
          <Button variant="glass" size="icon-sm" aria-label="Compare with last season"><ArrowLeftRight className="size-4" /></Button>
        </div>
      </div>
      <div className="tw-bars mt-4" role="list" aria-label="Planned harvest by month">
        {months.map((m, i) => (
          <div
            key={m} role="listitem" className="tw-bar"
            data-now={i === PLAN.now ? "" : undefined} data-ready={ready ? "" : undefined}
            style={{ ["--i" as string]: i }} title={`${m}: ${PLAN.tonnes[i]} t`}
          >
            <div style={{ height: `${heights[i] * 0.82}%` }} />
            <span>{m}</span>
            <b className="sr-only">{PLAN.tonnes[i]} tonnes</b>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function Dashboard() {
  const ready = useReady();
  const [layer, setLayer] = useState<Layer>("growth");
  const [pin, setPin] = useState<string | null>("l07");

  return (
    <div className="nk-root tw" data-theme="borealis" data-material="glass">
      <div className="tw-frame">
        <TopBar />
        <Rail />
        <section className="tw-map" aria-label="Farm map">
          <Scene layer={layer} active={pin} onPick={id => setPin(p => (p === id ? null : id))} />
          <div className="tw-layers" role="radiogroup" aria-label="Map layer">
            {LAYERS.map(l => (
              <Button
                key={l.id}
                role="radio"
                aria-checked={layer === l.id}
                variant={layer === l.id ? "default" : "glass"}
                size="sm"
                pill
                className="shrink-0 justify-center"
                onClick={() => setLayer(l.id)}
              >
                {l.label}
              </Button>
            ))}
          </div>
        </section>
        <aside className="tw-side" aria-label="Farm status">
          <Overview ready={ready} />
          <TaskCard ready={ready} />
          <Messages />
        </aside>
        <section className="tw-bottom" aria-label="Season">
          <Mix ready={ready} />
          <Plan ready={ready} />
        </section>
      </div>
    </div>
  );
}
