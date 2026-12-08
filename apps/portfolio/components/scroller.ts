"use client";

import { createContext, use } from "react";

/**
 * The element the portfolio scrolls. In the original site this was the page
 * itself (window); inside a desktop window it is the app's own scroller.
 * The navigation events below are dispatched on it, so they stay inside this
 * window instead of going through the shared `window`.
 */
export const ScrollerContext = createContext<HTMLDivElement | null>(null);

export function useScroller() {
  const scroller = use(ScrollerContext);
  if (!scroller) throw new Error("Portfolio components must render inside <ScrollerContext>.");
  return scroller;
}

/** Ask the flight to scroll to a section: detail `{ id }`. */
export const NAVIGATE_EVENT = "navigate-flight-section";
/** The flight reports its progress: detail `{ progress, activeId }`. */
export const PROGRESS_EVENT = "flight-progress-update";
