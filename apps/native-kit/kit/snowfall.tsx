"use client";
/**
 * <Snowfall> — Gentle snow, a blizzard or a snow-globe swirl.
 * A Dotmotion animation (see dot-motion.tsx): live, pointer-reactive, and
 * paused off-screen and for reduced motion.
 *
 *   <Snowfall fit="cover" label="" />   // behind a hero
 *   <Snowfall variant="blizzard" />
 */
import { DotMotion, type DotMotionProps } from "./dot-motion";

/** Variant → Dotmotion preset. Open a preset in Dotmotion to tune it further. */
export const snowfallVariants = {
  gentle: "gentle-snow",
  blizzard: "blizzard",
  globe: "snow-globe",
} as const;

export type SnowfallProps = Omit<DotMotionProps, "preset" | "text" | "font" | "weight"> & {
  /** Default "gentle". */
  variant?: "gentle" | "blizzard" | "globe";
};

export function Snowfall({ variant = "gentle", label = "Snowfall", ...props }: SnowfallProps) {
  return <DotMotion preset={snowfallVariants[variant]} label={label} {...props} />;
}
