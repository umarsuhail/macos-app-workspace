"use client";
/**
 * InputOTP — boxes for one-time codes. It's one real input underneath, so
 * paste, SMS autofill (autocomplete="one-time-code") and screen readers work.
 *
 *   <InputOTP length={6} onComplete={(code) => verify(code)} />
 */
import * as React from "react";
import { cn } from "./utils";

const slotVariants = {
  default: "rounded-lg border border-input surface-control",
  /** The active box gets a gradient border and glow. */
  gradient: "rounded-lg border border-input surface-control",
  /** Lines instead of boxes. */
  underline: "rounded-none border-0 border-b-2 border-input bg-transparent",
};

export type InputOTPProps = {
  length?: number;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Called once every box is filled. */
  onComplete?: (value: string) => void;
  /** Gap after every n boxes, e.g. 3 → "123 456". */
  groupSize?: number;
  /** "digits" (default) or "alphanumeric". */
  pattern?: "digits" | "alphanumeric";
  variant?: keyof typeof slotVariants;
  disabled?: boolean;
  autoFocus?: boolean;
  name?: string;
  className?: string;
  "aria-label"?: string;
};

export function InputOTP({
  length = 6,
  value,
  defaultValue = "",
  onValueChange,
  onComplete,
  groupSize,
  pattern = "digits",
  variant = "default",
  disabled,
  autoFocus,
  name,
  className,
  "aria-label": ariaLabel = "One-time code",
}: InputOTPProps) {
  const [inner, setInner] = React.useState(defaultValue);
  const [focused, setFocused] = React.useState(false);
  const current = (value ?? inner).slice(0, length);
  const strip = pattern === "digits" ? /\D/g : /[^a-zA-Z0-9]/g;
  const activeIndex = Math.min(current.length, length - 1);

  return (
    <div data-slot="input-otp" className={cn("relative inline-flex items-center gap-2", disabled && "opacity-50", className)}>
      {Array.from({ length }, (_, i) => {
        const char = current[i];
        const active = focused && i === activeIndex;
        return (
          <React.Fragment key={i}>
            {groupSize && i > 0 && i % groupSize === 0 ? <span aria-hidden="true" className="h-0.5 w-3 rounded-full bg-muted-foreground/40" /> : null}
            <span
              aria-hidden="true"
              data-active={active || undefined}
              className={cn(
                "relative flex size-11 items-center justify-center text-lg font-semibold tabular-nums text-foreground transition-[border-color,box-shadow] duration-150",
                slotVariants[variant],
                active && variant === "default" && "border-ring ring-2 ring-ring/30",
                active && variant === "gradient" && "border-gradient glow-sm",
                active && variant === "underline" && "border-primary"
              )}
            >
              {char ?? (active ? <span className="h-5 w-px animate-caret bg-foreground motion-reduce:animate-none" /> : null)}
            </span>
          </React.Fragment>
        );
      })}
      <input
        aria-label={ariaLabel}
        autoComplete="one-time-code"
        inputMode={pattern === "digits" ? "numeric" : "text"}
        maxLength={length}
        name={name}
        disabled={disabled}
        autoFocus={autoFocus}
        value={current}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSelect={(e) => {
          // Keep the caret at the end, so typing always fills the next box
          const el = e.currentTarget;
          const end = el.value.length;
          if (el.selectionStart !== end || el.selectionEnd !== end) el.setSelectionRange(end, end);
        }}
        onChange={(e) => {
          const next = e.target.value.replace(strip, "").slice(0, length);
          if (value === undefined) setInner(next);
          onValueChange?.(next);
          if (next.length === length && current.length !== length) onComplete?.(next);
        }}
        className="absolute inset-0 size-full cursor-text bg-transparent text-transparent caret-transparent opacity-0 outline-none disabled:cursor-not-allowed"
      />
    </div>
  );
}
