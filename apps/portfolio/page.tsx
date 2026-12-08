"use client";

import { useState } from "react";
import MultiverseFlight from "./components/MultiverseFlight";
import RouteMap from "./components/RouteMap";
import { ScrollerContext } from "./components/scroller";
import "./portfolio.css";

// The portfolio from e:\work\pf, running inside a desktop window. It scrolls
// its own .pf-scroller instead of the page, and sizes itself to the window
// with container units (cqw/cqh) instead of the viewport (vw/vh).
export default function Portfolio() {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);

  return (
    <div className="pf-root">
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
