"use client";
/**
 * <Petals> — Sakura petals falling, or blown across on a breeze.
 * A Dotmotion animation (see dot-motion.tsx): live, pointer-reactive, and
 * paused off-screen and for reduced motion.
 *
 *   <Petals />
 *   <Petals variant="breeze" fit="cover" label="" />
 */
import { DotMotion, type DotMotionProps } from "./dot-motion";

/** Variant → Dotmotion preset. Open a preset in Dotmotion to tune it further. */
export const petalsVariants = {
  falling: "falling-petals",
  breeze: "petal-breeze",
} as const;

export type PetalsProps = Omit<DotMotionProps, "preset" | "text" | "font" | "weight"> & {
  /** Default "falling". */
  variant?: "falling" | "breeze";
};

export function Petals({ variant = "falling", label = "Petals", ...props }: PetalsProps) {
  return <DotMotion preset={petalsVariants[variant]} label={label} {...props} />;
}
