"use client";
/**
 * Tooltip — a short label on hover or keyboard focus. Opens in the top layer,
 * so it's never clipped; Esc hides it. Wrap one focusable element:
 *
 *   <Tooltip content="Copy link"><Button size="icon" aria-label="Copy link">…</Button></Tooltip>
 */
import * as React from "react";
import { placeFloating, type Align, type Side } from "./popover";
import { cn } from "./utils";

const variants = {
  /** Inverted: dark on light themes, light on dark themes. */
  default: "bg-foreground text-background",
  glass: "material-glass surface border text-foreground",
  gradient: "bg-gradient text-gradient-foreground",
};

export type TooltipProps = {
  content: React.ReactNode;
  children: React.ReactElement<{ "aria-describedby"?: string }>;
  side?: Side;
  align?: Align;
  /** Wait this long on hover before showing, in ms. Default 250. */
  delay?: number;
  variant?: keyof typeof variants;
  className?: string;
};

export function Tooltip({ content, children, side = "top", align = "center", delay = 250, variant = "default", className }: TooltipProps) {
  const id = React.useId();
  const anchorRef = React.useRef<HTMLSpanElement>(null);
  const tipRef = React.useRef<HTMLSpanElement>(null);
  const timer = React.useRef<number | undefined>(undefined);

  const show = (wait: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const tip = tipRef.current;
      const anchor = anchorRef.current;
      if (!tip || !anchor) return;
      if (!tip.matches(":popover-open")) tip.showPopover();
      placeFloating(anchor.getBoundingClientRect(), tip, side, align, 6);
    }, wait);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    if (tipRef.current?.matches(":popover-open")) tipRef.current.hidePopover();
  };

  React.useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <span
      ref={anchorRef}
      data-slot="tooltip"
      className="inline-flex"
      onPointerEnter={(e) => e.pointerType !== "touch" && show(delay)}
      onPointerLeave={hide}
      onFocus={() => show(0)}
      onBlur={hide}
      onKeyDown={(e) => e.key === "Escape" && hide()}
    >
      {React.cloneElement(children, { "aria-describedby": id })}
      <span
        ref={tipRef}
        id={id}
        role="tooltip"
        popover="manual"
        className={cn(
          "pointer-events-none inset-auto m-0 block [&:not(:popover-open)]:hidden max-w-64 rounded-md px-2.5 py-1.5 text-xs font-medium leading-snug shadow-lg",
          "[&:popover-open]:animate-pop-in data-[side=top]:[--nk-pop-y:3px] data-[side=bottom]:[--nk-pop-y:-3px]",
          variants[variant],
          className
        )}
      >
        {content}
      </span>
    </span>
  );
}
