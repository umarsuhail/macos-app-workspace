"use client";
/**
 * <Sparkles> — Twinkles, falling glitter, firework sparkles or a swirl of magic dust.
 * A Dotmotion animation (see dot-motion.tsx): live, pointer-reactive, and
 * paused off-screen and for reduced motion.
 *
 *   <Sparkles />
 *   <Sparkles variant="dust" colors={["#c4b5fd", "#ffffff"]} />
 */
import { DotMotion, type DotMotionProps } from "./dot-motion";

/** Variant → Dotmotion preset. Open a preset in Dotmotion to tune it further. */
export const sparklesVariants = {
  twinkle: "twinkle-field",
  glitter: "glitter-fall",
  firework: "firework-sparkle",
  dust: "magic-dust",
} as const;

export type SparklesProps = Omit<DotMotionProps, "preset" | "text" | "font" | "weight"> & {
  /** Default "twinkle". */
  variant?: "twinkle" | "glitter" | "firework" | "dust";
};

export function Sparkles({ variant = "twinkle", label = "Sparkles", ...props }: SparklesProps) {
  return <DotMotion preset={sparklesVariants[variant]} label={label} {...props} />;
}
