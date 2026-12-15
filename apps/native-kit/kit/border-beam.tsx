/**
 * BorderBeam — a beam of light that travels around an element's border.
 * Put it inside any positioned, rounded element:
 *
 *   <Card className="relative">…<BorderBeam /></Card>
 */
import * as React from "react";
import { cn } from "./utils";

export type BorderBeamProps = {
  /** Seconds for one lap. Default 6. */
  duration?: number;
  /** Border width in px. Default 1.5. */
  width?: number;
  /** How much of the border the beam covers, 0–1. Default 0.25. */
  length?: number;
  /** Run counter-clockwise. */
  reverse?: boolean;
  /** Start part-way round, in seconds — to offset two beams. */
  delay?: number;
  className?: string;
};

export function BorderBeam({ duration = 6, width = 1.5, length = 0.25, reverse, delay = 0, className }: BorderBeamProps) {
  const start = Math.round((1 - length) * 360);
  return (
    <span
      aria-hidden="true"
      data-slot="border-beam"
      className={cn("pointer-events-none absolute inset-0 rounded-[inherit] animate-beam motion-reduce:animate-none", className)}
      style={{
        padding: width,
        background: `conic-gradient(from var(--nk-angle), transparent 0deg, transparent ${start}deg, var(--gradient-from) ${start + (360 - start) * 0.35}deg, var(--gradient-via) ${start + (360 - start) * 0.7}deg, var(--gradient-to) 360deg)`,
        mask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)",
        WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
        WebkitMaskComposite: "xor",
        animationDuration: `${duration}s`,
        animationDirection: reverse ? "reverse" : undefined,
        animationDelay: delay ? `${-delay}s` : undefined,
      }}
    />
  );
}
