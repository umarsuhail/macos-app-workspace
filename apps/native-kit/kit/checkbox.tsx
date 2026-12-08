"use client";
import * as React from "react";
import { cn } from "./utils";

export type CheckboxProps = Omit<React.ComponentProps<"input">, "type"> & {
  /** Optional text to the right; clicking it toggles too. */
  label?: React.ReactNode;
  onCheckedChange?: (checked: boolean) => void;
};

/** A real <input type="checkbox">, so it works in forms and with React Hook Form. */
export function Checkbox({ label, className, id, onChange, onCheckedChange, ...props }: CheckboxProps) {
  const autoId = React.useId();
  const inputId = id ?? autoId;

  const box = (
    <span className="relative inline-flex size-4 shrink-0">
      <input
        data-slot="checkbox"
        type="checkbox"
        id={inputId}
        onChange={(e) => {
          onChange?.(e);
          onCheckedChange?.(e.target.checked);
        }}
        className={cn(
          "peer size-4 cursor-pointer appearance-none rounded-[4px] border border-primary surface-control checked:bg-primary",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "disabled:cursor-not-allowed disabled:opacity-50"
        )}
        {...props}
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className="pointer-events-none absolute inset-0 hidden size-4 text-primary-foreground peer-checked:block"
      >
        <path d="M4 8.5l2.5 2.5L12 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );

  if (!label) return <span className={cn("inline-flex", className)}>{box}</span>;

  return (
    <label
      htmlFor={inputId}
      className={cn("inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground", className)}
    >
      {box}
      {label}
    </label>
  );
}
