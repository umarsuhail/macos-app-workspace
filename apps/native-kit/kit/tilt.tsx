"use client";
/**
 * Tilt — leans toward the pointer in 3D, with an optional glare.
 * Off on touch screens and for people who prefer reduced motion.
 *
 *   <Tilt className="rounded-2xl"><Card>…</Card></Tilt>
 */
import * as React from "react";
import { cn } from "./utils";

export type TiltProps = React.ComponentProps<"div"> & {
  /** Max lean in degrees. Default 10. */
  max?: number;
  /** Grow a little while hovered. Default 1.02. */
  scale?: number;
  /** A soft light that follows the pointer. Default true. */
  glare?: boolean;
  /** Distance of the viewer in px; smaller is more dramatic. Default 900. */
  perspective?: number;
};

export function Tilt({ max = 10, scale = 1.02, glare = true, perspective = 900, className, children, style, ...props }: TiltProps) {
  const inner = React.useRef<HTMLDivElement>(null);
  const frame = React.useRef(0);

  const reset = () => {
    cancelAnimationFrame(frame.current);
    const el = inner.current;
    if (!el) return;
    el.style.transform = "";
    el.style.setProperty("--glare-o", "0");
  };

  return (
    <div
      data-slot="tilt"
      style={{ perspective, ...style }}
      onPointerMove={(e) => {
        if (e.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const el = inner.current;
        if (!el) return;
        const r = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
          el.style.transform = `rotateX(${(0.5 - py) * max * 2}deg) rotateY(${(px - 0.5) * max * 2}deg) scale(${scale})`;
          el.style.setProperty("--glare-x", `${px * 100}%`);
          el.style.setProperty("--glare-y", `${py * 100}%`);
          el.style.setProperty("--glare-o", "1");
        });
      }}
      onPointerLeave={reset}
      className={cn("[transform-style:preserve-3d]", className)}
      {...props}
    >
      <div
        ref={inner}
        className="relative rounded-[inherit] transition-transform duration-300 ease-out will-change-transform [transform-style:preserve-3d]"
      >
        {children}
        {glare ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] mix-blend-overlay transition-opacity duration-300"
            style={{
              opacity: "var(--glare-o, 0)",
              background: "radial-gradient(circle at var(--glare-x, 50%) var(--glare-y, 50%), rgb(255 255 255 / 0.55), transparent 55%)",
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
