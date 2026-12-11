"use client";
/**
 * <Fire> — A campfire, rising embers, a candle flame or a torch with sparks.
 * A Dotmotion animation (see dot-motion.tsx): live, pointer-reactive, and
 * paused off-screen and for reduced motion.
 *
 *   <Fire />
 *   <Fire variant="embers" fit="cover" label="" />   // a background
 */
import { DotMotion, type DotMotionProps } from "./dot-motion";

/** Variant → Dotmotion preset. Open a preset in Dotmotion to tune it further. */
export const fireVariants = {
  campfire: "campfire",
  embers: "rising-embers",
  candle: "candle-flame",
  torch: "torch-sparks",
} as const;

export type FireProps = Omit<DotMotionProps, "preset" | "text" | "font" | "weight"> & {
  /** Default "campfire". */
  variant?: "campfire" | "embers" | "candle" | "torch";
};

export function Fire({ variant = "campfire", label = "Fire", ...props }: FireProps) {
  return <DotMotion preset={fireVariants[variant]} label={label} {...props} />;
}
