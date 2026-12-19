"use client";

import { useEffect, useRef, useState } from "react";
import MultiverseFlight from "./components/MultiverseFlight";
import RouteMap from "./components/RouteMap";
import { NAVIGATE_EVENT, PROGRESS_EVENT, ScrollerContext } from "./components/scroller";
import { sectionForKey, sectionFromHash } from "./components/sections";
import "./portfolio.css";

// The portfolio from e:\work\pf, running inside a desktop window. It scrolls
// its own .pf-scroller instead of the page, and sizes itself to the window
// with container units (cqw/cqh) instead of the viewport (vw/vh).
export default function Portfolio() {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const active = useRef("home");

  useEffect(() => {
    if (!scroller) return;
    // Opened on its own at /apps/portfolio#projects, it starts at that stop, and the
    // address follows the stop so it can be shared. Inside the desktop it leaves the URL alone.
    const standalone = !root.current?.closest(".window");
    const go = (id: string) => scroller.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: { id } }));
    const start = standalone ? sectionFromHash(window.location.hash) : null;
    const timer = start ? setTimeout(() => go(start), 300) : undefined;

    const onProgress = (event: Event) => {
      const id = (event as CustomEvent<{ activeId?: string }>).detail?.activeId;
      if (!id || id === active.current) return;
      active.current = id;
      if (standalone) history.replaceState(null, "", id === "home" ? window.location.pathname : `#${id}`);
    };
    // Arrow keys, Page Up/Down, J/K, Home/End and 1–7 move stop to stop while this window has focus.
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const owner = root.current?.closest(".window");
      if (owner && !owner.classList.contains("window-focused")) return;
      if ((event.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]")) return;
      const target = sectionForKey(event.key, active.current);
      if (!target) return;
      event.preventDefault();
      if (target === active.current) return;
      // Counted as reached at once, so pressing again during the flight goes one further.
      active.current = target;
      go(target);
    };
    scroller.addEventListener(PROGRESS_EVENT, onProgress);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      scroller.removeEventListener(PROGRESS_EVENT, onProgress);
      window.removeEventListener("keydown", onKey);
    };
  }, [scroller]);

  return (
    <div className="pf-root" ref={root}>
      <div ref={setScroller} className="pf-scroller">
        {scroller && (
          <ScrollerContext value={scroller}>
            <main className="relative z-10">
              <MultiverseFlight />
            </main>
          </ScrollerContext>
        )}
      </div>
      {scroller && (
        <ScrollerContext value={scroller}>
          <RouteMap />
        </ScrollerContext>
      )}
    </div>
  );
}
