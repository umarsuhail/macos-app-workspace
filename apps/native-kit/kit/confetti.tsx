"use client";
/**
 * <Confetti> — Confetti for a win: a burst, a side cannon, steady rain or gold.
 * A Dotmotion animation (see dot-motion.tsx): live, pointer-reactive, and
 * paused off-screen and for reduced motion.
 *
 *   <Confetti />                              // bursts every loop; tap to fire again
 *   <Confetti variant="cannon" key={wins} /> // fire again by changing the key
 */
import { DotMotion, type DotMotionProps } from "./dot-motion";

/** Variant → Dotmotion preset. Open a preset in Dotmotion to tune it further. */
export const confettiVariants = {
  burst: "confetti-burst",
  cannon: "side-cannon",
  rain: "confetti-rain",
  gold: "gold-celebration",
} as const;

export type ConfettiProps = Omit<DotMotionProps, "preset" | "text" | "font" | "weight"> & {
  /** Default "burst". */
  variant?: "burst" | "cannon" | "rain" | "gold";
};

export function Confetti({ variant = "burst", label = "Confetti", ...props }: ConfettiProps) {
  return <DotMotion preset={confettiVariants[variant]} label={label} {...props} />;
}
