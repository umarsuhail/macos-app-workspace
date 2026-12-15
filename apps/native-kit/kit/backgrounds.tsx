/**
 * Decorative backgrounds. Each fills its nearest positioned parent and sits behind
 * the content — give the parent `relative isolate overflow-hidden`.
 *
 *   <GridPattern />  <DotPattern />  <GradientMesh />  <Noise />  <Meteors />
 */
import * as React from "react";
import { cn } from "./utils";

type Fade = "radial" | "top" | "bottom" | "none";
const fades: Record<Fade, string | undefined> = {
  radial: "radial-gradient(ellipse at center, #000 30%, transparent 75%)",
  top: "linear-gradient(to bottom, #000, transparent 85%)",
  bottom: "linear-gradient(to top, #000, transparent 85%)",
  none: undefined,
};
const base = "pointer-events-none absolute inset-0 -z-10";
const line = "color-mix(in oklab, var(--foreground) 9%, transparent)";

export type PatternProps = {
  /** Cell size in px. */
  size?: number;
  /** Where the pattern fades out. Default "radial". */
  fade?: Fade;
  className?: string;
};

/** Thin grid lines, like graph paper. */
export function GridPattern({ size = 40, fade = "radial", className }: PatternProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(base, className)}
      style={{
        backgroundImage: `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
        backgroundSize: `${size}px ${size}px`,
        maskImage: fades[fade],
        WebkitMaskImage: fades[fade],
      }}
    />
  );
}

/** A field of small dots. */
export function DotPattern({ size = 20, fade = "radial", className }: PatternProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(base, className)}
      style={{
        backgroundImage: `radial-gradient(color-mix(in oklab, var(--foreground) 18%, transparent) 1px, transparent 1.5px)`,
        backgroundSize: `${size}px ${size}px`,
        maskImage: fades[fade],
        WebkitMaskImage: fades[fade],
      }}
    />
  );
}

/** Soft blobs of the theme's gradient colors. */
export function GradientMesh({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn(base, "bg-mesh", className)} />;
}

/** Fine film grain — adds texture to flat gradients. */
export function Noise({ opacity = 0.07, className }: { opacity?: number; className?: string }) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`;
  return (
    <div
      aria-hidden="true"
      className={cn(base, "mix-blend-overlay", className)}
      style={{ opacity, backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")` }}
    />
  );
}

// Deterministic "random" numbers, so server and client render the same meteors
const rand = (i: number, seed: number) => {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** Shooting stars streaking across, for dark heroes. */
export function Meteors({ count = 14, className }: { count?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={cn(base, "overflow-hidden motion-reduce:hidden", className)}>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="absolute size-0.5 animate-meteor rounded-full bg-foreground shadow-[0_0_0_1px_rgb(255_255_255/0.08)] before:absolute before:right-0 before:top-1/2 before:h-px before:w-16 before:-translate-y-1/2 before:bg-gradient-to-r before:from-foreground/70 before:to-transparent before:content-['']"
          style={{
            top: `${-5 + rand(i, 1) * 40}%`,
            left: `${10 + rand(i, 2) * 95}%`,
            animationDelay: `${rand(i, 3) * 6}s`,
            animationDuration: `${4 + rand(i, 4) * 6}s`,
          }}
        />
      ))}
    </div>
  );
}
