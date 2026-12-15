/**
 * Marquee — content that scrolls by forever: logo walls, testimonials, tickers.
 *
 *   <Marquee pauseOnHover fade>{logos}</Marquee>
 *   <Marquee vertical reverse duration={40}>{quotes}</Marquee>
 */
import * as React from "react";
import { cn } from "./utils";

export type MarqueeProps = {
  children: React.ReactNode;
  /** Seconds for one loop. Default 30. */
  duration?: number;
  /** Space between items, any CSS length. Default "1rem". */
  gap?: string;
  reverse?: boolean;
  pauseOnHover?: boolean;
  vertical?: boolean;
  /** Fade the edges out. Default true. */
  fade?: boolean;
  className?: string;
};

export function Marquee({ children, duration = 30, gap = "1rem", reverse, pauseOnHover, vertical, fade = true, className }: MarqueeProps) {
  const mask = vertical
    ? "linear-gradient(to bottom, transparent, #000 12%, #000 88%, transparent)"
    : "linear-gradient(to right, transparent, #000 10%, #000 90%, transparent)";
  return (
    <div
      data-slot="marquee"
      className={cn("group/marquee flex overflow-hidden", vertical ? "flex-col" : "flex-row", className)}
      style={{ "--nk-gap": gap, gap, ...(fade ? { maskImage: mask, WebkitMaskImage: mask } : {}) } as React.CSSProperties}
    >
      {[0, 1].map((copy) => (
        <div
          key={copy}
          aria-hidden={copy === 1 || undefined}
          className={cn(
            "flex shrink-0 justify-around motion-reduce:animate-none",
            vertical ? "flex-col animate-marquee-vertical" : "flex-row animate-marquee",
            pauseOnHover && "group-hover/marquee:[animation-play-state:paused]"
          )}
          style={{ gap, animationDuration: `${duration}s`, animationDirection: reverse ? "reverse" : undefined }}
        >
          {children}
        </div>
      ))}
    </div>
  );
}
