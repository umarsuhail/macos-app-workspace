/**
 * Timeline — a vertical feed of events: activity, changelogs, order tracking.
 *
 *   <Timeline items={[{ title: "Deployed", time: "2m ago", tone: "success" }, …]} variant="gradient" />
 */
import * as React from "react";
import { cn } from "./utils";

const tones = {
  default: "bg-muted-foreground",
  primary: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  info: "bg-info",
  gradient: "bg-gradient",
};

export type TimelineItem = {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** When it happened, shown on the right (or below on cards). */
  time?: React.ReactNode;
  /** An icon in a bubble instead of a dot. */
  icon?: React.ReactNode;
  tone?: keyof typeof tones;
};

export type TimelineProps = {
  items: TimelineItem[];
  /** "default" (a quiet line), "gradient" (the line is the theme gradient) or "cards" (each event in a card). */
  variant?: "default" | "gradient" | "cards";
  className?: string;
};

export function Timeline({ items, variant = "default", className }: TimelineProps) {
  return (
    <ol data-slot="timeline" className={cn("relative grid gap-0", className)}>
      {items.map((item, i) => {
        const last = i === items.length - 1;
        return (
          <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
            {!last ? (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute left-[15px] top-8 bottom-0 w-px",
                  variant === "gradient" ? "bg-gradient [--gradient-angle:180deg]" : "bg-border"
                )}
              />
            ) : null}
            <span className="relative z-10 flex size-8 shrink-0 items-center justify-center">
              {item.icon ? (
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full ring-4 ring-background [&_svg]:size-4",
                    item.tone === "gradient" ? "bg-gradient text-gradient-foreground" : "surface-muted text-foreground"
                  )}
                >
                  {item.icon}
                </span>
              ) : (
                <span className={cn("size-2.5 rounded-full ring-4 ring-background", tones[item.tone ?? (variant === "gradient" ? "gradient" : "default")])} />
              )}
            </span>
            <div className={cn("min-w-0 flex-1 pt-1", variant === "cards" && "surface -mt-0.5 rounded-xl border p-4")}>
              <div className={cn("flex items-baseline gap-3", variant === "cards" && "flex-col gap-0.5 @2xl:flex-row @2xl:gap-3")}>
                <div className="min-w-0 flex-1 text-sm font-medium text-foreground">{item.title}</div>
                {item.time ? <time className="shrink-0 text-xs text-muted-foreground">{item.time}</time> : null}
              </div>
              {item.description ? <div className="mt-1 text-sm text-muted-foreground">{item.description}</div> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
