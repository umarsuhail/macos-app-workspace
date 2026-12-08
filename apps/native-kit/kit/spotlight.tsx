"use client";
/**
 * <Spotlight> — a soft light that follows the cursor across whatever it wraps.
 * Made for glass cards:
 *
 *   <Spotlight className="rounded-xl"><Card material="glass">…</Card></Spotlight>
 *
 * Updates a CSS variable on pointer move (no React re-renders), hides on touch
 * screens and for visitors who prefer reduced motion.
 */
import * as React from "react";
import { cn } from "./utils";

export type SpotlightProps = React.ComponentProps<"div"> & {
  /** Radius of the light in px. Default 320. */
  size?: number;
  /** How bright, 0–1. Default 0.18. */
  strength?: number;
};

export function Spotlight({ size = 320, strength = 0.18, className, children, onPointerMove, onPointerLeave, ...props }: SpotlightProps) {
  const ref = React.useRef<HTMLDivElement>(null);

  return (
    <div
      ref={ref}
      data-slot="spotlight"
      onPointerMove={(e) => {
        onPointerMove?.(e);
        const el = ref.current;
        if (!el || e.pointerType === "touch") return;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--spot-x", `${e.clientX - r.left}px`);
        el.style.setProperty("--spot-y", `${e.clientY - r.top}px`);
        el.style.setProperty("--spot-o", "1");
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        ref.current?.style.setProperty("--spot-o", "0");
      }}
      className={cn("group/spot relative isolate", className)}
      {...props}
    >
      {children}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] transition-opacity duration-300 motion-reduce:hidden"
        style={{
          opacity: "var(--spot-o, 0)",
          background: `radial-gradient(${size}px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgb(255 255 255 / ${strength}), transparent 70%)`,
        }}
      />
    </div>
  );
}
