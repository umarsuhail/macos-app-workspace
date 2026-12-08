import * as React from "react";
import { cn } from "./utils";

export type TextareaProps = React.ComponentProps<"textarea"> & { error?: boolean };

export function Textarea({ className, error, ...props }: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      aria-invalid={error || props["aria-invalid"] || undefined}
      className={cn(
        "flex min-h-24 w-full surface-control rounded-md border border-input px-3 py-2 text-base text-foreground @3xl:text-sm",
        "placeholder:text-muted-foreground",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "aria-invalid:border-destructive aria-invalid:ring-destructive",
        className
      )}
      {...props}
    />
  );
}
