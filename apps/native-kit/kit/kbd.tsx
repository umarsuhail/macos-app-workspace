import * as React from "react";
import { cn } from "./utils";

const variants = {
  /** A keycap with a slightly deeper bottom edge. */
  default: "border border-b-2 border-border surface-muted text-muted-foreground",
  outline: "border border-border text-muted-foreground",
  glass: "material-glass surface border text-foreground",
  /** No box — for tight spots like menu shortcuts. */
  ghost: "text-muted-foreground",
};

export type KbdProps = React.ComponentProps<"kbd"> & {
  variant?: keyof typeof variants;
  size?: "sm" | "default";
};

/** A keyboard key: <Kbd>⌘</Kbd><Kbd>K</Kbd> */
export function Kbd({ className, variant = "default", size = "default", ...props }: KbdProps) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "inline-flex select-none items-center justify-center gap-0.5 rounded-md font-sans font-medium [&_svg]:size-3",
        size === "sm" ? "h-5 min-w-5 px-1 text-[11px]" : "h-6 min-w-6 px-1.5 text-xs",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

/** Several keys pressed together: <KbdGroup keys={["⌘", "Shift", "P"]} /> */
export function KbdGroup({ keys, className, ...props }: Omit<KbdProps, "children"> & { keys: string[] }) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      {keys.map((k) => (
        <Kbd key={k} {...props}>
          {k}
        </Kbd>
      ))}
    </span>
  );
}
