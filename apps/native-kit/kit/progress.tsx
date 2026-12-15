"use client";
/**
 * Progress — a bar (Progress) or a ring (ProgressRing). Leave out `value`
 * for an indeterminate bar.
 *
 *   <Progress value={64} variant="gradient" />
 *   <ProgressRing value={72} />
 */
import * as React from "react";
import { cn } from "./utils";

const fills = {
  default: "bg-primary",
  gradient: "bg-gradient",
  /** Gradient with colored light. */
  glow: "bg-gradient glow-sm",
  /** Moving diagonal stripes. */
  striped:
    "bg-primary bg-[linear-gradient(45deg,rgb(255_255_255/0.2)_25%,transparent_25%,transparent_50%,rgb(255_255_255/0.2)_50%,rgb(255_255_255/0.2)_75%,transparent_75%,transparent)] bg-[length:1rem_1rem] animate-stripes motion-reduce:animate-none",
};

const sizes = { sm: "h-1", default: "h-2", lg: "h-3" };

export type ProgressProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** 0–max. Leave out (or null) for an indeterminate bar. */
  value?: number | null;
  max?: number;
  variant?: keyof typeof fills;
  size?: keyof typeof sizes;
};

export function Progress({ value, max = 100, variant = "default", size = "default", className, ...props }: ProgressProps) {
  const indeterminate = value === undefined || value === null;
  const pct = indeterminate ? 0 : Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={indeterminate ? undefined : value}
      data-slot="progress"
      className={cn(
        "relative w-full rounded-full surface-muted",
        variant === "glow" && !indeterminate ? "overflow-visible" : "overflow-hidden",
        sizes[size],
        className
      )}
      {...props}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.32,0.72,0,1)]",
          fills[variant],
          indeterminate && "w-2/5 animate-indeterminate motion-reduce:animate-none"
        )}
        style={indeterminate ? undefined : { width: `${pct}%` }}
      />
    </div>
  );
}

export type ProgressRingProps = {
  value: number;
  max?: number;
  /** Diameter in px. Default 72. */
  size?: number;
  /** Stroke width in px. Default 7. */
  thickness?: number;
  variant?: "default" | "gradient";
  /** What's shown in the middle. Default: the percentage. Pass null for nothing. */
  children?: React.ReactNode;
  className?: string;
  "aria-label"?: string;
};

export function ProgressRing({
  value,
  max = 100,
  size = 72,
  thickness = 7,
  variant = "gradient",
  children,
  className,
  "aria-label": ariaLabel,
}: ProgressRingProps) {
  const gid = `nk-ring-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const pct = Math.min(1, Math.max(0, value / max));
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={ariaLabel}
      data-slot="progress-ring"
      className={cn("relative inline-grid place-items-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: "var(--gradient-from)" }} />
            <stop offset="50%" style={{ stopColor: "var(--gradient-via)" }} />
            <stop offset="100%" style={{ stopColor: "var(--gradient-to)" }} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={thickness} style={{ stroke: "var(--muted)" }} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className="transition-[stroke-dashoffset] duration-700 ease-[cubic-bezier(0.32,0.72,0,1)]"
          style={{ stroke: variant === "gradient" ? `url(#${gid})` : "var(--primary)" }}
        />
      </svg>
      <span className="absolute text-sm font-semibold tabular-nums" style={{ fontSize: Math.max(11, size * 0.2) }}>
        {children === undefined ? `${Math.round(pct * 100)}%` : children}
      </span>
    </div>
  );
}
