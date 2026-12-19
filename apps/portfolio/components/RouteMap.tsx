"use client";

import { useEffect, useState } from "react";
import { NAVIGATE_EVENT, PROGRESS_EVENT, useScroller } from "./scroller";
import { SECTIONS, neighbor } from "./sections";

const stops = SECTIONS;

const LAST_STOP = stops[stops.length - 1].progress;

export default function RouteMap() {
  const scroller = useScroller();
  const [activeId, setActiveId] = useState("home");
  const [journeyProgress, setJourneyProgress] = useState(0);

  useEffect(() => {
    const handleProgressUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<{
        progress?: number;
        activeId?: string;
      }>;
      if (typeof customEvent.detail?.progress === "number") {
        const clamped = Math.min(1, Math.max(0, customEvent.detail.progress));
        // Quantize so React can skip re-renders for sub-visible changes
        setJourneyProgress(Math.round(clamped * 500) / 500);
      }
      if (customEvent.detail?.activeId) {
        setActiveId(customEvent.detail.activeId);
      }
    };

    scroller.addEventListener(PROGRESS_EVENT, handleProgressUpdate);
    return () => scroller.removeEventListener(PROGRESS_EVENT, handleProgressUpdate);
  }, [scroller]);

  const navigate = (id: string) => {
    setActiveId(id);
    scroller.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: { id } }));
  };

  // Position along the visible track, normalized to the final stop
  const trackPosition = (p: number) => (p / LAST_STOP) * 100;
  const fillHeight = Math.min(trackPosition(journeyProgress), 100);

  const index = Math.max(0, stops.findIndex((s) => s.id === activeId));

  return (
    <>
    {/* Narrow windows: a compact bar with the current stop and its neighbors */}
    <nav
      aria-label="Sections"
      className="absolute inset-x-3 top-3 z-50 flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/75 px-2 py-1.5 backdrop-blur-md @min-[40rem]:hidden"
    >
      <button
        type="button"
        aria-label="Previous section"
        disabled={index === 0}
        onClick={() => navigate(neighbor(activeId, -1))}
        className="grid size-8 place-items-center rounded-full text-lg text-sky-100 disabled:opacity-30"
      >
        ‹
      </button>
      <span className="flex-1 truncate text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-sky-100" aria-live="polite">
        {index + 1} / {stops.length} · {stops[index].label}
      </span>
      <button
        type="button"
        aria-label="Next section"
        disabled={index === stops.length - 1}
        onClick={() => navigate(neighbor(activeId, 1))}
        className="grid size-8 place-items-center rounded-full text-lg text-sky-100 disabled:opacity-30"
      >
        ›
      </button>
    </nav>
    <nav
      aria-label="Journey route map"
      className="absolute right-4 top-1/2 z-50 hidden -translate-y-1/2 @min-[40rem]:block @min-[64rem]:right-8"
    >
      <div className="relative h-[62cqh] w-10">
        {/* Route track */}
        <div className="absolute left-1/2 top-0 h-full w-[3px] -translate-x-1/2 rounded-full bg-white/10" />

        {/* Traveled portion */}
        <div
          className="absolute left-1/2 top-0 w-[3px] -translate-x-1/2 rounded-full bg-[linear-gradient(180deg,#38bdf8_0%,#34d399_100%)] shadow-[0_0_12px_rgba(56,189,248,0.6)] transition-[height] duration-300 ease-out"
          style={{ height: `${fillHeight}%` }}
        />

        {/* Ship marker riding the route */}
        <div
          className="absolute left-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] bg-sky-200 shadow-[0_0_16px_rgba(125,211,252,0.9)] transition-[top] duration-300 ease-out"
          style={{ top: `${fillHeight}%` }}
        />

        {/* Stations */}
        {stops.map((stop) => {
          const isActive = activeId === stop.id;
          const isPassed = journeyProgress >= stop.progress;
          return (
            <button
              key={stop.id}
              type="button"
              onClick={() => navigate(stop.id)}
              aria-label={`Go to ${stop.label}`}
              aria-current={isActive ? "step" : undefined}
              className="group absolute left-1/2 -translate-x-1/2 -translate-y-1/2 p-2"
              style={{ top: `${trackPosition(stop.progress)}%` }}
            >
              <span
                className={`block h-3 w-3 rounded-full border-2 transition-all duration-300 ${
                  isActive
                    ? "scale-125 border-sky-100 bg-sky-300 shadow-[0_0_14px_rgba(125,211,252,0.9)]"
                    : isPassed
                      ? "border-emerald-200/70 bg-emerald-300/80"
                      : "border-white/30 bg-slate-900/80 group-hover:border-sky-300/70"
                }`}
              />
              <span
                className={`pointer-events-none absolute right-full top-1/2 mr-3 -translate-y-1/2 whitespace-nowrap rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] backdrop-blur-md transition-all duration-300 ${
                  isActive
                    ? "border-sky-200/30 bg-slate-900/80 text-sky-100 opacity-100"
                    : "border-white/10 bg-slate-900/70 text-slate-300 opacity-0 group-hover:opacity-100"
                }`}
              >
                {stop.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
    </>
  );
}
