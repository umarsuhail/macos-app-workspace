/**
 * GradientText — text filled with the theme gradient.
 *
 *   <GradientText as="h1" className="text-5xl font-bold">Ship faster</GradientText>
 *   <GradientText animate="pan">moving</GradientText>   <GradientText animate="shine">premium</GradientText>
 */
import * as React from "react";
import { cn } from "./utils";

type Tag = "span" | "h1" | "h2" | "h3" | "h4" | "p" | "div" | "strong";

export type GradientTextProps = React.HTMLAttributes<HTMLElement> & {
  as?: Tag;
  /** "none" (default), "pan" (colors drift) or "shine" (a glint sweeps across). */
  animate?: "none" | "pan" | "shine";
};

export function GradientText({ as: Comp = "span", animate = "none", className, style, ...props }: GradientTextProps) {
  const shine =
    animate === "shine"
      ? {
          backgroundImage:
            "linear-gradient(110deg, transparent 40%, rgb(255 255 255 / 0.85) 50%, transparent 60%), linear-gradient(90deg, var(--gradient-from), var(--gradient-via), var(--gradient-to))",
          backgroundSize: "250% 100%, 100% 100%",
          backgroundRepeat: "no-repeat",
          animation: "nk-shine 3.5s ease-in-out infinite",
        }
      : undefined;
  return (
    <Comp
      data-slot="gradient-text"
      className={cn(
        "text-gradient",
        animate === "pan" && "gradient-animate [--gradient-angle:90deg]",
        animate !== "none" && "motion-reduce:[animation:none]",
        className
      )}
      style={{ ...shine, ...style }}
      {...props}
    />
  );
}
