"use client";
/**
 * Slider — the native range input, restyled: keyboard, touch and screen
 * readers work as they do for any <input type="range">.
 *
 *   <Slider aria-label="Volume" defaultValue={40} variant="gradient" showValue />
 */
import * as React from "react";
import { cn } from "./utils";

const thumb =
  "[&::-webkit-slider-thumb]:size-[18px] [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_1px_4px_rgb(0_0_0/0.25)] [&::-webkit-slider-thumb]:transition-transform active:[&::-webkit-slider-thumb]:scale-110 active:[&::-webkit-slider-thumb]:cursor-grabbing " +
  "[&::-moz-range-thumb]:size-[18px] [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:shadow-[0_1px_4px_rgb(0_0_0/0.25)] " +
  "focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-webkit-slider-thumb]:ring-ring/30 focus-visible:[&::-moz-range-thumb]:ring-4 focus-visible:[&::-moz-range-thumb]:ring-ring/30";

const thumbBorder = {
  default: "[&::-webkit-slider-thumb]:border-primary [&::-moz-range-thumb]:border-primary",
  gradient: "[&::-webkit-slider-thumb]:border-gradient-via [&::-moz-range-thumb]:border-gradient-via",
};

const fill = {
  default: "linear-gradient(var(--primary), var(--primary))",
  gradient: "linear-gradient(90deg, var(--gradient-from), var(--gradient-via), var(--gradient-to))",
};

export type SliderProps = Omit<React.ComponentProps<"input">, "type" | "value" | "defaultValue" | "onChange" | "size"> & {
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  variant?: keyof typeof fill;
  /** Show the value next to the slider; pass a function to format it. */
  showValue?: boolean | ((value: number) => React.ReactNode);
  containerClassName?: string;
};

export function Slider({
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  variant = "default",
  showValue = false,
  className,
  containerClassName,
  ...props
}: SliderProps) {
  const [inner, setInner] = React.useState(defaultValue ?? min);
  const current = value ?? inner;
  const pct = ((current - min) / (max - min || 1)) * 100;

  return (
    <div data-slot="slider" className={cn("flex w-full items-center gap-3", containerClassName)}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={current}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (value === undefined) setInner(v);
          onValueChange?.(v);
        }}
        className={cn(
          "h-2 w-full min-w-0 cursor-pointer appearance-none rounded-full bg-transparent outline-none disabled:cursor-not-allowed disabled:opacity-50",
          thumb,
          thumbBorder[variant],
          className
        )}
        style={{
          background: `${fill[variant]} 0 0 / ${pct}% 100% no-repeat, var(--muted-bg, var(--muted))`,
        }}
        {...props}
      />
      {showValue ? (
        <span className="min-w-[3ch] shrink-0 text-right text-sm font-medium tabular-nums text-muted-foreground">
          {typeof showValue === "function" ? showValue(current) : current}
        </span>
      ) : null}
    </div>
  );
}
