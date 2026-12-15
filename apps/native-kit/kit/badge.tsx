import * as React from "react";
import { cn } from "./utils";

const variants = {
  default: "bg-primary text-primary-foreground",
  secondary: "bg-secondary text-secondary-foreground",
  accent: "bg-accent text-accent-foreground",
  outline: "border-border text-foreground",
  /** Tinted with the primary color. */
  soft: "border-primary/15 bg-primary/10 text-primary dark:bg-primary/15",
  /** The theme's gradient. */
  gradient: "bg-gradient text-gradient-foreground",
  /** The gradient with a sweep of light, for "New" and "Pro". */
  shine: "shine bg-gradient text-gradient-foreground",
  /** A gradient border on a see-through badge. */
  "gradient-outline": "border-gradient text-foreground",
  glass: "material-glass surface text-foreground",
  destructive: "bg-destructive text-destructive-foreground",
  success: "bg-success text-success-foreground",
  warning: "bg-warning text-warning-foreground",
  info: "bg-info text-info-foreground",
};

const sizes = {
  sm: "gap-1 px-2 py-px text-[11px]",
  default: "gap-1.5 px-2.5 py-0.5 text-xs",
  lg: "gap-1.5 px-3 py-1 text-sm",
};

export type BadgeVariant = keyof typeof variants;
export type BadgeSize = keyof typeof sizes;

export type BadgeProps = React.ComponentProps<"span"> & {
  variant?: BadgeVariant;
  size?: BadgeSize;
  /** A status dot before the text, in the text color. "pulse" makes it ping. */
  dot?: boolean | "pulse";
};

export function Badge({ className, variant = "default", size = "default", dot, children, ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      className={cn(
        "inline-flex w-fit shrink-0 items-center whitespace-nowrap rounded-full border border-transparent font-semibold [&_svg]:size-3",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {dot ? (
        <span aria-hidden="true" className="relative flex size-1.5">
          {dot === "pulse" ? (
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60 motion-reduce:hidden" />
          ) : null}
          <span className="relative inline-flex size-1.5 rounded-full bg-current" />
        </span>
      ) : null}
      {children}
    </span>
  );
}
