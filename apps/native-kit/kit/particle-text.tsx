"use client";
/**
 * <ParticleText> — words drawn in particles that gather, hold and scatter.
 * A Dotmotion animation (see dot-motion.tsx), in any Google Font.
 *
 *   <ParticleText text="Hello" />
 *   <ParticleText text={"Launch\nday"} effect="vortex" font="Bebas Neue" />
 *   <ParticleText text="Sale" effect="neon" font="Monoton" colors={["#ff4d6d", "#4d96ff"]} />
 *
 * Particles repel from the pointer; a tap plays it from the start.
 */
import { DotMotion, type DotMotionProps } from "./dot-motion";

/** Effect → Dotmotion preset. Open a preset in Dotmotion to tune it further. */
export const particleTextEffects = {
  assemble: "text-assemble",
  explode: "text-explode",
  vortex: "vortex-title",
  rain: "letter-rain",
  sweep: "sweep-reveal",
  confetti: "confetti-word",
  bloom: "sakura-bloom",
  sparkle: "sparkle-name",
  warp: "warp-in",
  ember: "ember-text",
  snow: "snow-letters",
  neon: "neon-sign",
  pixel: "pixel-burst",
} as const;

export type ParticleTextEffect = keyof typeof particleTextEffects;

export type ParticleTextProps = Omit<DotMotionProps, "preset" | "text"> & {
  text: string;
  /** Default "assemble". */
  effect?: ParticleTextEffect;
};

export function ParticleText({ text, effect = "assemble", label, ...props }: ParticleTextProps) {
  return <DotMotion preset={particleTextEffects[effect]} text={text} label={label ?? text.replace(/\n/g, " ")} {...props} />;
}
