import * as React from "react";
import { cn } from "./utils";

/** Pulsing placeholder. Size it with classes: <Skeleton className="h-4 w-32" /> */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("surface-muted animate-pulse rounded-md", className)}
      {...props}
    />
  );
}
