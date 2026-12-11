"use client";
/**
 * <Starfield> — A twinkling night sky, a warp-speed starfield or shooting stars.
 * A Dotmotion animation (see dot-motion.tsx): live, pointer-reactive, and
 * paused off-screen and for reduced motion.
 *
 *   <Starfield fit="cover" label="" />
 *   <Starfield variant="warp" speed={1.5} />
 */
import { DotMotion, type DotMotionProps } from "./dot-motion";

/** Variant → Dotmotion preset. Open a preset in Dotmotion to tune it further. */
export const starfieldVariants = {
  night: "night-sky",
  warp: "starfield-warp",
  shooting: "shooting-stars",
} as const;

export type StarfieldProps = Omit<DotMotionProps, "preset" | "text" | "font" | "weight"> & {
  /** Default "night". */
  variant?: "night" | "warp" | "shooting";
};

export function Starfield({ variant = "night", label = "Starfield", ...props }: StarfieldProps) {
  return <DotMotion preset={starfieldVariants[variant]} label={label} {...props} />;
}
