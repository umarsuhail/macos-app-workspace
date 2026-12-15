import * as React from "react";
import { materialClass } from "./material";
import type { Material } from "./themes";
import { cn } from "./utils";

const variants = {
  default: "surface border",
  /** Lifted off the page with a soft shadow. */
  elevated: "surface border shadow-xl shadow-black/[0.06] dark:shadow-black/40",
  /** Just a border, no fill. */
  outline: "border border-border bg-transparent",
  /** A wash of the theme's gradient. */
  soft: "border border-border/60 bg-gradient-soft",
  /** A gradient border. Works on glass too. */
  gradient: "surface border border-gradient",
  /** A gradient border with colored light around it. */
  glow: "surface border border-gradient glow",
};

export type CardVariant = keyof typeof variants;

export type CardProps = React.ComponentProps<"div"> & {
  variant?: CardVariant;
  /** Override the app's material for this card: "solid", "glass" or "frosted". */
  material?: Material;
  /** Lifts on hover, for cards that are links or buttons. */
  interactive?: boolean;
};

export function Card({ className, variant = "default", material, interactive, ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      data-variant={variant}
      className={cn(
        "rounded-xl text-card-foreground",
        variants[variant],
        interactive &&
          "cursor-pointer transition-[transform,box-shadow,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/[0.07] dark:hover:shadow-black/50 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        materialClass(material),
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn("flex flex-col gap-1.5 p-6", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 data-slot="card-title" className={cn("text-lg font-semibold leading-none tracking-tight", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="card-description" className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("px-6 pb-6", className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-footer" className={cn("flex items-center gap-2 px-6 pb-6", className)} {...props} />;
}
