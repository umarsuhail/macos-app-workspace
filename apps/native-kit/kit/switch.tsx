"use client";
import * as React from "react";
import { cn } from "./utils";

export type SwitchProps = Omit<React.ComponentProps<"button">, "onChange" | "value"> & {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** With a name, the switch posts "on" in a <form> when checked. */
  name?: string;
};

export function Switch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  disabled,
  name,
  className,
  onClick,
  ...props
}: SwitchProps) {
  const [inner, setInner] = React.useState(defaultChecked);
  const on = checked ?? inner;

  return (
    <>
      <button
        data-slot="switch"
        type="button"
        role="switch"
        aria-checked={on}
        data-state={on ? "checked" : "unchecked"}
        disabled={disabled}
        onClick={(e) => {
          onClick?.(e);
          if (e.defaultPrevented) return;
          if (checked === undefined) setInner(!on);
          onCheckedChange?.(!on);
        }}
        className={cn(
          "peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "disabled:cursor-not-allowed disabled:opacity-50",
          on ? "bg-primary" : "bg-input",
          className
        )}
        {...props}
      >
        <span
          className={cn(
            "pointer-events-none block size-5 rounded-full bg-background shadow-sm transition-transform",
            on ? "translate-x-5" : "translate-x-0"
          )}
        />
      </button>
      {name && on ? <input type="hidden" name={name} value="on" /> : null}
    </>
  );
}
