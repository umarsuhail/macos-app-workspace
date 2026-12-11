"use client";
/**
 * <DotMotion> — Dotmotion's particle animations as a component: confetti,
 * sparkles, fire, snow, stars, petals and particle text. It runs the same
 * engine as the Dotmotion editor, live on a <canvas>, and reacts to the pointer.
 *
 *   <DotMotion preset="confetti-burst" />
 *   <DotMotion preset="text-assemble" text="Hello" font="Bebas Neue" />
 *   <div className="relative">
 *     <DotMotion preset="gentle-snow" fit="cover" />   // a background
 *     …
 *   </div>
 *
 * Fonts: any CSS font-family, or a Google Fonts family name from the catalogue
 * (it's fetched from fonts.googleapis.com when used). It pauses off-screen and
 * for visitors who prefer reduced motion (unless ignoreReducedMotion).
 * Tune a preset in Dotmotion, then export it as its own component.
 */
import { useEffect, useRef, type CSSProperties } from "react";
import { findGoogleFont, fontValue, motionConfig, mountCanvas, MOTION_PRESETS } from "./dot-motion-runtime";
import { cn } from "./utils";

export type DotMotionProps = {
  /** A Dotmotion preset id, such as "confetti-burst" or "text-assemble". */
  preset: string;
  /** Text presets: the words to draw (several lines with \n). */
  text?: string;
  /** Text presets: a Google Fonts family ("Bebas Neue") or any CSS font-family. */
  font?: string;
  /** Text presets: 100–900. */
  weight?: number;
  /** Replace the particle colours. */
  colors?: string[];
  /** 1 = as designed. */
  speed?: number;
  /** What the pointer does to the particles. Default "repel" ("none" with fit="cover"). */
  interaction?: "repel" | "attract" | "none";
  /** How hard the pointer pushes, px/s². Default 2400. */
  strength?: number;
  /** How far the pointer reaches, px. Default 90. */
  radius?: number;
  paused?: boolean;
  /** Tap or click to play from the start. Default true ("false" with fit="cover"). */
  replayOnTap?: boolean;
  ignoreReducedMotion?: boolean;
  /** "contain": a square that fills the width (default). "cover": fills a positioned parent, as a background. */
  fit?: "contain" | "cover";
  /** Accessible name. Pass "" for a decorative background. */
  label?: string;
  className?: string;
  style?: CSSProperties;
};

/** Every preset DotMotion can play, with the text and font text presets were tuned with. */
export const dotMotionPresets = MOTION_PRESETS;

const resolveFont = (font?: string) => {
  if (!font) return undefined;
  const g = findGoogleFont(font);
  return g ? fontValue(g) : font;
};

export function DotMotion({
  preset,
  text,
  font,
  weight,
  colors,
  speed = 1,
  interaction,
  strength = 2400,
  radius = 90,
  paused = false,
  replayOnTap,
  ignoreReducedMotion = false,
  fit = "contain",
  label,
  className,
  style,
}: DotMotionProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef<ReturnType<typeof mountCanvas> | null>(null);
  const info = MOTION_PRESETS.find((p: { id: string }) => p.id === preset);
  const cover = fit === "cover";
  const opts = {
    // Text presets always draw their own letters, so the font can change
    text: info?.text !== undefined ? (text ?? info.text) : undefined,
    font: resolveFont(font),
    weight,
    colors,
    speed,
    interaction: interaction ?? (cover ? "none" : "repel"),
    strength,
    radius,
    paused,
    replayOnTap: replayOnTap ?? !cover,
    ignoreReducedMotion,
  };
  const latest = useRef(opts);
  useEffect(() => {
    latest.current = opts;
  });

  useEffect(() => {
    const config = motionConfig(preset);
    if (!ref.current || !config) return;
    live.current = mountCanvas(ref.current, config, latest.current);
    return () => {
      live.current?.destroy();
      live.current = null;
    };
  }, [preset]);

  const colorKey = JSON.stringify(colors);
  useEffect(() => {
    live.current?.update(latest.current);
  }, [text, font, weight, colorKey, speed, interaction, strength, radius, paused, replayOnTap, ignoreReducedMotion]);

  const decorative = label === "";
  return (
    <canvas
      ref={ref}
      data-slot="dot-motion"
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : (label ?? info?.title ?? "Animation")}
      className={cn(cover ? "pointer-events-none absolute inset-0 -z-10 size-full object-cover" : "block w-full", className)}
      style={{ ...(cover ? null : { aspectRatio: "1 / 1", touchAction: "pan-y" }), ...style }}
    />
  );
}
