import * as React from "react";
import { cn } from "./utils";

export type InputProps = React.ComponentProps<"input"> & {
  /** Shows a red border and sets aria-invalid. */
  error?: boolean;
};

export function Input({ className, error, type = "text", ...props }: InputProps) {
  return (
    <input
      data-slot="input"
      type={type}
      aria-invalid={error || props["aria-invalid"] || undefined}
      className={cn(
        "flex h-10 w-full min-w-0 surface-control rounded-md border border-input px-3 py-2 text-base text-foreground @3xl:text-sm",
        "placeholder:text-muted-foreground file:border-0 file:bg-transparent file:text-sm file:font-medium",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "aria-invalid:border-destructive aria-invalid:ring-destructive",
        className
      )}
      {...props}
    />
  );
}
