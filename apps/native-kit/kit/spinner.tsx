/**
 * Spinner — loading indicators in six styles.
 *
 *   <Spinner />  <Spinner variant="gradient" size="lg" />  <Spinner variant="dots" />
 */
import * as React from "react";
import { cn } from "./utils";

const sizes = { sm: 16, default: 24, lg: 36 };

export type SpinnerProps = {
  /** ring, gradient, dots, bars, pulse or orbit. */
  variant?: "ring" | "gradient" | "dots" | "bars" | "pulse" | "orbit";
  size?: keyof typeof sizes | number;
  /** Read by screen readers. Default "Loading". */
  label?: string;
  className?: string;
};

export function Spinner({ variant = "ring", size = "default", label = "Loading", className }: SpinnerProps) {
  const px = typeof size === "number" ? size : sizes[size];
  const box = { width: px, height: px };
  let art: React.ReactNode;

  if (variant === "ring") {
    art = (
      <svg viewBox="0 0 24 24" fill="none" className="size-full animate-spin" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="3" opacity="0.2" />
        <path d="M21.5 12a9.5 9.5 0 0 0-9.5-9.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  } else if (variant === "gradient") {
    art = (
      <span
        aria-hidden="true"
        className="block size-full animate-spin rounded-full"
        style={{
          background: "conic-gradient(from 0deg, transparent 10%, var(--gradient-from), var(--gradient-via), var(--gradient-to))",
          mask: `radial-gradient(farthest-side, transparent calc(100% - ${Math.max(2, px / 8)}px), #000 calc(100% - ${Math.max(2, px / 8)}px + 1px))`,
          WebkitMask: `radial-gradient(farthest-side, transparent calc(100% - ${Math.max(2, px / 8)}px), #000 calc(100% - ${Math.max(2, px / 8)}px + 1px))`,
        }}
      />
    );
  } else if (variant === "dots") {
    art = (
      <span aria-hidden="true" className="flex size-full items-center justify-center gap-[12%]">
        {[0, 1, 2].map((i) => (
          <span key={i} className="aspect-square w-[24%] animate-dot rounded-full bg-current" style={{ animationDelay: `${i * 0.16}s` }} />
        ))}
      </span>
    );
  } else if (variant === "bars") {
    art = (
      <span aria-hidden="true" className="flex size-full items-center justify-center gap-[10%]">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-full w-[14%] animate-bar rounded-full bg-current" style={{ animationDelay: `${i * 0.12}s` }} />
        ))}
      </span>
    );
  } else if (variant === "pulse") {
    art = (
      <span aria-hidden="true" className="relative flex size-full items-center justify-center">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-gradient opacity-60" />
        <span className="relative inline-flex size-1/2 rounded-full bg-gradient" />
      </span>
    );
  } else {
    art = (
      <span aria-hidden="true" className="relative block size-full animate-spin rounded-full border-2 border-current/20 [animation-duration:1.4s]">
        <span className="absolute -top-[3px] left-1/2 size-[6px] -translate-x-1/2 rounded-full bg-gradient glow-sm" />
      </span>
    );
  }

  return (
    <span role="status" data-slot="spinner" className={cn("inline-flex shrink-0 text-foreground motion-reduce:[&_*]:[animation-duration:3s]", className)} style={box}>
      {art}
      <span className="sr-only">{label}</span>
    </span>
  );
}
