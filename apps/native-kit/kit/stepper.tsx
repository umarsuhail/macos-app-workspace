"use client";
/**
 * Stepper — where someone is in a multi-step flow (checkout, onboarding).
 *
 *   <Stepper current={1} steps={[{ title: "Account" }, { title: "Profile" }, { title: "Done" }]} />
 *
 * Pass onStepClick to let people jump back to a finished step.
 */
import * as React from "react";
import { cn } from "./utils";

export type Step = { title: React.ReactNode; description?: React.ReactNode; icon?: React.ReactNode };

export type StepperProps = {
  steps: Step[];
  /** Index of the current step (0-based). Steps before it are done. */
  current: number;
  orientation?: "horizontal" | "vertical";
  variant?: "default" | "gradient";
  /** Makes finished steps clickable. */
  onStepClick?: (index: number) => void;
  className?: string;
};

function Check() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function Stepper({ steps, current, orientation = "horizontal", variant = "default", onStepClick, className }: StepperProps) {
  const vertical = orientation === "vertical";
  const doneFill = variant === "gradient" ? "bg-gradient text-gradient-foreground border-transparent" : "bg-primary text-primary-foreground border-primary";
  const lineFill = variant === "gradient" ? "bg-gradient" : "bg-primary";

  return (
    <ol
      data-slot="stepper"
      aria-label="Progress"
      className={cn(vertical ? "flex flex-col" : "flex w-full items-start", className)}
    >
      {steps.map((step, i) => {
        const state = i < current ? "done" : i === current ? "current" : "upcoming";
        const last = i === steps.length - 1;
        const clickable = !!onStepClick && state === "done";
        const bubble = (
          <span
            className={cn(
              "relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors duration-300 [&_svg]:size-4",
              state === "done" && doneFill,
              state === "current" && "border-primary surface-control text-foreground ring-4 ring-primary/15",
              state === "current" && variant === "gradient" && "border-gradient-via ring-gradient-via/20",
              state === "upcoming" && "border-border surface-control text-muted-foreground"
            )}
          >
            {state === "done" ? <Check /> : (step.icon ?? i + 1)}
          </span>
        );
        const text = (
          <span className={cn("grid min-w-0 gap-0.5", vertical ? "pb-8 pt-1.5" : "mt-2.5 px-1 text-center")}>
            <span className={cn("text-sm font-medium leading-tight", state === "upcoming" ? "text-muted-foreground" : "text-foreground")}>
              {step.title}
            </span>
            {step.description ? <span className="text-xs text-muted-foreground">{step.description}</span> : null}
          </span>
        );
        const content = clickable ? (
          <button
            type="button"
            onClick={() => onStepClick?.(i)}
            className={cn(
              "flex cursor-pointer rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              vertical ? "gap-3" : "flex-col items-center"
            )}
          >
            {bubble}
            {text}
          </button>
        ) : (
          <div className={cn("flex", vertical ? "gap-3" : "flex-col items-center")}>
            {bubble}
            {text}
          </div>
        );

        return (
          <li
            key={i}
            aria-current={state === "current" ? "step" : undefined}
            className={cn("relative", vertical ? "flex" : "flex flex-1 justify-center")}
          >
            {content}
            {!last ? (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute overflow-hidden rounded-full bg-border",
                  vertical ? "left-[17px] top-10 h-[calc(100%-2.75rem)] w-0.5" : "left-[calc(50%+1.5rem)] right-[calc(-50%+1.5rem)] top-[17px] h-0.5"
                )}
              >
                <span
                  className={cn("absolute inset-0 origin-left transition-transform duration-500 ease-out", lineFill, vertical && "origin-top")}
                  style={{ transform: i < current ? "none" : vertical ? "scaleY(0)" : "scaleX(0)" }}
                />
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
