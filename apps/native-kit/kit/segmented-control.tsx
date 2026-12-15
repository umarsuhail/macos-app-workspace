"use client";
/**
 * SegmentedControl — a row of options where exactly one is on, with a sliding
 * highlight. Like iOS's segmented control; use it for views, ranges and modes.
 *
 *   <SegmentedControl
 *     aria-label="Range"
 *     defaultValue="week"
 *     options={[{ value: "day", label: "Day" }, { value: "week", label: "Week" }, { value: "month", label: "Month" }]}
 *   />
 */
import * as React from "react";
import { cn } from "./utils";

export type SegmentedOption = {
  value: string;
  label?: React.ReactNode;
  icon?: React.ReactNode;
  /** Needed when there's only an icon. */
  "aria-label"?: string;
  disabled?: boolean;
};

const tracks = {
  default: "surface-muted rounded-lg p-1",
  glass: "material-glass surface rounded-full border p-1",
  gradient: "surface-muted rounded-full p-1",
  outline: "rounded-lg border border-border p-1",
};
const thumbs = {
  default: "rounded-md surface-control shadow-sm ring-1 ring-black/5 dark:ring-white/10",
  glass: "rounded-full bg-background/80 shadow-sm dark:bg-white/15",
  gradient: "rounded-full bg-gradient glow-sm",
  outline: "rounded-md bg-primary",
};
const activeText = {
  default: "text-foreground",
  glass: "text-foreground",
  gradient: "text-gradient-foreground",
  outline: "text-primary-foreground",
};
const sizes = { sm: "h-7 px-2.5 text-xs", default: "h-8 px-3.5 text-sm", lg: "h-10 px-5 text-sm" };

export type SegmentedControlProps = {
  options: SegmentedOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: keyof typeof tracks;
  size?: keyof typeof sizes;
  /** Stretch to the container's width, segments sharing it equally. */
  fullWidth?: boolean;
  className?: string;
  "aria-label"?: string;
};

const useIsoLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

export function SegmentedControl({
  options,
  value,
  defaultValue,
  onValueChange,
  variant = "default",
  size = "default",
  fullWidth,
  className,
  "aria-label": ariaLabel,
}: SegmentedControlProps) {
  const [inner, setInner] = React.useState(defaultValue ?? options[0]?.value);
  const current = value ?? inner;
  const trackRef = React.useRef<HTMLDivElement>(null);
  const thumbRef = React.useRef<HTMLSpanElement>(null);

  const choose = (v: string) => {
    if (value === undefined) setInner(v);
    onValueChange?.(v);
  };

  useIsoLayoutEffect(() => {
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!track || !thumb) return;
    const place = () => {
      const on = track.querySelector<HTMLElement>('[aria-checked="true"]');
      if (!on) {
        thumb.style.opacity = "0";
        return;
      }
      thumb.style.width = `${on.offsetWidth}px`;
      thumb.style.height = `${on.offsetHeight}px`;
      thumb.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
      thumb.style.opacity = "1";
    };
    place();
    const id = requestAnimationFrame(() => track.setAttribute("data-ready", ""));
    const ro = new ResizeObserver(place);
    ro.observe(track);
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
    };
  }, [current]);

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label={ariaLabel}
      data-slot="segmented-control"
      onKeyDown={(e) => {
        const enabled = options.filter((o) => !o.disabled);
        const i = enabled.findIndex((o) => o.value === current);
        const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!step || i < 0) return;
        e.preventDefault();
        const next = enabled[(i + step + enabled.length) % enabled.length];
        choose(next.value);
        e.currentTarget.querySelector<HTMLElement>(`[data-value="${CSS.escape(next.value)}"]`)?.focus();
      }}
      className={cn(
        "group/seg relative isolate inline-flex w-fit max-w-full items-center",
        tracks[variant],
        fullWidth && "flex w-full",
        className
      )}
    >
      <span
        ref={thumbRef}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute left-0 top-0 -z-10 opacity-0",
          "group-data-[ready]/seg:transition-[transform,width,height] group-data-[ready]/seg:duration-300 group-data-[ready]/seg:ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          thumbs[variant]
        )}
      />
      {options.map((o) => {
        const on = o.value === current;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o["aria-label"]}
            data-value={o.value}
            disabled={o.disabled}
            tabIndex={on ? 0 : -1}
            onClick={() => choose(o.value)}
            className={cn(
              "inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors duration-200 [&_svg]:size-4",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
              (variant === "glass" || variant === "gradient") && "rounded-full",
              sizes[size],
              fullWidth && "flex-1",
              on ? activeText[variant] : "text-muted-foreground hover:text-foreground"
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
