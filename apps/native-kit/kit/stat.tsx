"use client";
/**
 * Stat — a KPI card: label, big number, change and an optional sparkline.
 * Sparkline is exported on its own too.
 *
 *   <Stat label="Revenue" value="$48,210" delta={12.4} data={[4, 6, 5, 8, 7, 9, 12]} />
 *   <Stat label="Users" value={<NumberTicker value={18420} />} variant="gradient" />
 */
import * as React from "react";
import { materialClass } from "./material";
import type { Material } from "./themes";
import { cn } from "./utils";

export type SparklineProps = {
  data: number[];
  /** Coordinate space; the SVG stretches to its container's width. */
  width?: number;
  height?: number;
  /** "gradient" (default), "primary" or "current" (the text color, for colored cards). */
  tone?: "gradient" | "primary" | "current";
  /** Shade the area under the line. Default true. */
  fill?: boolean;
  className?: string;
};

export function Sparkline({ data, width = 160, height = 40, tone = "gradient", fill = true, className }: SparklineProps) {
  const id = `nk-spark-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pad = 3;
  const pts = data.map((v, i) => [
    (i / (data.length - 1)) * width,
    pad + (1 - (v - min) / (max - min || 1)) * (height - pad * 2),
  ]);
  // Smooth curve through the points
  let line = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    line += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  const area = `${line} L${width},${height} L0,${height} Z`;
  const stroke = tone === "gradient" ? `url(#${id}-s)` : tone === "primary" ? "var(--primary)" : "currentColor";
  const areaFill = tone === "gradient" ? `url(#${id}-a)` : tone === "primary" ? "var(--primary)" : "currentColor";

  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true" className={cn("h-10 w-full overflow-visible", className)}>
      <defs>
        <linearGradient id={`${id}-s`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" style={{ stopColor: "var(--gradient-from)" }} />
          <stop offset="50%" style={{ stopColor: "var(--gradient-via)" }} />
          <stop offset="100%" style={{ stopColor: "var(--gradient-to)" }} />
        </linearGradient>
        <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: "var(--gradient-via)", stopOpacity: 0.35 }} />
          <stop offset="100%" style={{ stopColor: "var(--gradient-via)", stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      {fill ? <path d={area} fill={areaFill} opacity={tone === "gradient" ? 1 : 0.14} /> : null}
      <path d={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const variants = {
  default: "surface border",
  /** A wash of the theme gradient. */
  soft: "border border-border/60 bg-gradient-soft",
  /** Filled with the gradient — for the headline number. */
  gradient: "border border-transparent bg-gradient text-gradient-foreground",
  glass: "material-glass surface border",
};

export type StatProps = {
  label: React.ReactNode;
  value: React.ReactNode;
  /** Change in percent; positive is green, negative red. */
  delta?: number;
  /** Text after the change, e.g. "vs last week". */
  deltaLabel?: React.ReactNode;
  /** Values for the sparkline. */
  data?: number[];
  icon?: React.ReactNode;
  variant?: keyof typeof variants;
  material?: Material;
  className?: string;
};

export function Stat({ label, value, delta, deltaLabel, data, icon, variant = "default", material, className }: StatProps) {
  const onGradient = variant === "gradient";
  const up = (delta ?? 0) >= 0;
  return (
    <div data-slot="stat" className={cn("flex flex-col gap-3 rounded-xl p-5", variants[variant], materialClass(material), className)}>
      <div className="flex items-center justify-between gap-3">
        <span className={cn("text-sm font-medium", onGradient ? "opacity-85" : "text-muted-foreground")}>{label}</span>
        {icon ? (
          <span
            className={cn(
              "flex size-8 items-center justify-center rounded-lg [&_svg]:size-4",
              onGradient ? "bg-white/20" : "bg-gradient-soft text-foreground"
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-3xl font-semibold tracking-tight tabular-nums">{value}</span>
        {delta !== undefined ? (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
              onGradient ? "bg-white/20" : up ? "bg-success/12 text-success" : "bg-destructive/12 text-destructive"
            )}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-3", !up && "rotate-90")}>
              <path d="M7 17 17 7M8 7h9v9" />
            </svg>
            {up ? "+" : ""}
            {delta}%
          </span>
        ) : null}
        {deltaLabel ? <span className={cn("text-xs", onGradient ? "opacity-80" : "text-muted-foreground")}>{deltaLabel}</span> : null}
      </div>
      {data ? <Sparkline data={data} tone={onGradient ? "current" : "gradient"} /> : null}
    </div>
  );
}
