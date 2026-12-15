"use client";
/**
 * Carousel — a swipeable row of slides on native scroll snapping: touch, trackpad
 * and keyboard scrolling work as usual. Arrows, dots and optional autoplay.
 *
 *   <Carousel aria-label="Featured" slideClassName="basis-full @2xl:basis-1/2">{slides}</Carousel>
 */
import * as React from "react";
import { cn } from "./utils";

export type CarouselProps = {
  children: React.ReactNode;
  /** Width of each slide, as basis classes. Default full width. */
  slideClassName?: string;
  showArrows?: boolean;
  showDots?: boolean;
  /** Advance every n ms (pauses on hover and focus). */
  autoplay?: number;
  className?: string;
  "aria-label"?: string;
};

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4">
      <path d={dir === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
    </svg>
  );
}

export function Carousel({ children, slideClassName = "basis-full", showArrows = true, showDots = true, autoplay, className, "aria-label": ariaLabel }: CarouselProps) {
  const slides = React.Children.toArray(children);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const paused = React.useRef(false);
  const [index, setIndex] = React.useState(0);
  const [edges, setEdges] = React.useState({ start: true, end: slides.length <= 1 });

  const goTo = React.useCallback((i: number) => {
    const track = trackRef.current;
    const el = track?.children[i] as HTMLElement | undefined;
    if (track && el) track.scrollTo({ left: el.offsetLeft - track.offsetLeft, behavior: "smooth" });
  }, []);

  const onScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const items = Array.from(track.children) as HTMLElement[];
    const x = track.scrollLeft;
    let best = 0;
    items.forEach((el, i) => {
      if (Math.abs(el.offsetLeft - track.offsetLeft - x) < Math.abs((items[best]?.offsetLeft ?? 0) - track.offsetLeft - x)) best = i;
    });
    setIndex(best);
    setEdges({ start: x <= 2, end: x + track.clientWidth >= track.scrollWidth - 2 });
  };

  React.useEffect(() => {
    if (!autoplay || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => {
      const track = trackRef.current;
      if (!track || paused.current) return;
      const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
      if (atEnd) track.scrollTo({ left: 0, behavior: "smooth" });
      else track.scrollBy({ left: track.clientWidth, behavior: "smooth" });
    }, autoplay);
    return () => window.clearInterval(t);
  }, [autoplay]);

  const arrow =
    "absolute top-1/2 z-10 inline-flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full material-glass surface border text-foreground shadow-md transition-opacity hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-0";

  return (
    <section
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      data-slot="carousel"
      className={cn("relative", className)}
      onPointerEnter={() => (paused.current = true)}
      onPointerLeave={() => (paused.current = false)}
      onFocus={() => (paused.current = true)}
      onBlur={() => (paused.current = false)}
    >
      <div
        ref={trackRef}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, i) => (
          <div key={i} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}`} className={cn("min-w-0 shrink-0 snap-start", slideClassName)}>
            {slide}
          </div>
        ))}
      </div>
      {showArrows && slides.length > 1 ? (
        <>
          <button type="button" aria-label="Previous slide" disabled={edges.start} onClick={() => goTo(Math.max(0, index - 1))} className={cn(arrow, "left-3")}>
            <Chevron dir="left" />
          </button>
          <button type="button" aria-label="Next slide" disabled={edges.end} onClick={() => goTo(Math.min(slides.length - 1, index + 1))} className={cn(arrow, "right-3")}>
            <Chevron dir="right" />
          </button>
        </>
      ) : null}
      {showDots && slides.length > 1 ? (
        <div className="mt-4 flex justify-center gap-1.5">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === index || undefined}
              onClick={() => goTo(i)}
              className={cn(
                "h-1.5 cursor-pointer rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                i === index ? "w-6 bg-gradient" : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60"
              )}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
