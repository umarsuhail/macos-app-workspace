/**
 * Ready-tuned Simulation layers, tuned on the default 400×400 canvas.
 * Positions are offsets from the canvas centre.
 */
import { makeLayer } from "../scene";
import type { Layer, SimParams } from "../types";
import { defaultSimParams } from "./params";

export type SimCategory = "confetti" | "sparkles" | "fire" | "snow" | "stars" | "sakura" | "shapes";
export type SimPreset = { id: string; title: string; category: SimCategory; params: Partial<SimParams>; needsLogo?: boolean };

export const SIM_CATEGORIES: { value: SimCategory | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "confetti", label: "Confetti" },
  { value: "sparkles", label: "Sparkles" },
  { value: "fire", label: "Fire" },
  { value: "snow", label: "Snow" },
  { value: "stars", label: "Stars" },
  { value: "sakura", label: "Sakura" },
  { value: "shapes", label: "Shapes" },
];

const CONFETTI = ["#ff4d6d", "#ffd23f", "#3bceac", "#4d96ff", "#ffffff", "#b388eb"];
const GOLD = ["#ffd166", "#f4b942", "#e9c46a", "#fff1c1"];
const FIRE = ["#fff3b0", "#ffd166", "#ff9f1c", "#ff6b35", "#e63946"];
const SNOW = ["#ffffff", "#eaf4ff", "#d6e9ff"];
const SAKURA = ["#ffc2d1", "#ffb3c6", "#ff8fab", "#fde2e4"];

const textSource = (text: string, o: { font?: string; weight?: number; size?: number; letterSpacing?: number } = {}): SimParams["source"] => ({
  kind: "text",
  text,
  font: o.font ?? "system-ui",
  weight: o.weight ?? 900,
  size: o.size ?? 110,
  letterSpacing: o.letterSpacing ?? 4,
  lineHeight: 1.1,
});
const GROTESK = '"Dotmotion Grotesk"';
const DOTO = '"Dotmotion Doto"';
const MONO = "ui-monospace, monospace";
const SERIF = "Georgia, serif";
const topLine = { emitter: "line", ex: 0, ey: -215, ew: 460, eAngle: 0 } as const;
const bottomLine = (ey: number, ew: number) => ({ emitter: "line", ex: 0, ey, ew, eAngle: 0 }) as const;

export const SIM_PRESETS: SimPreset[] = [
  /* ---------- Confetti ---------- */
  {
    id: "confetti-burst",
    title: "Confetti burst",
    category: "confetti",
    params: { mode: "burst", emitter: "point", ex: 0, ey: 60, bursts: [0], count: 220, speedMin: 260, speedMax: 520, direction: -90, spread: 75, gravity: 380, drag: 1.3, turbulence: 30, spin: 420, lifeMin: 2.6, lifeMax: 3.6, look: "confetti", sizeMin: 6, sizeMax: 10, fadeIn: 0, fadeOut: 0.2, colors: CONFETTI },
  },
  {
    id: "side-cannon",
    title: "Side cannon",
    category: "confetti",
    params: { mode: "burst", emitter: "point", ex: -200, ey: 190, bursts: [0], count: 200, speedMin: 320, speedMax: 560, direction: -55, spread: 30, gravity: 360, drag: 1.2, turbulence: 30, spin: 420, lifeMin: 2.6, lifeMax: 3.6, look: "confetti", sizeMin: 6, sizeMax: 10, fadeIn: 0, fadeOut: 0.2, colors: CONFETTI },
  },
  {
    id: "confetti-rain",
    title: "Confetti rain",
    category: "confetti",
    params: { mode: "stream", emitter: "area", count: 140, speedMin: 30, speedMax: 70, direction: 90, spread: 30, gravity: 40, drag: 0.6, turbulence: 40, spin: 260, lifeMin: 2.5, lifeMax: 4, look: "confetti", sizeMin: 5, sizeMax: 9, fadeIn: 0.2, fadeOut: 0.3, colors: CONFETTI },
  },
  {
    id: "gold-celebration",
    title: "Gold celebration",
    category: "confetti",
    params: { mode: "burst", emitter: "point", ex: 0, ey: 40, bursts: [0, 0.45], count: 260, speedMin: 200, speedMax: 460, direction: -90, spread: 110, gravity: 320, drag: 1.4, turbulence: 30, spin: 380, lifeMin: 1.6, lifeMax: 2.1, look: "confetti", sizeMin: 5, sizeMax: 9, fadeIn: 0, fadeOut: 0.25, colors: GOLD },
  },

  /* ---------- Sparkles ---------- */
  {
    id: "twinkle-field",
    title: "Twinkle field",
    category: "sparkles",
    params: { mode: "stream", emitter: "area", count: 60, speedMin: 0, speedMax: 6, spread: 360, gravity: 0, drag: 0, turbulence: 0, spin: 30, lifeMin: 1, lifeMax: 2, look: "sparkle", sizeMin: 6, sizeMax: 14, sizeOverLife: "pulse", fadeIn: 0.4, fadeOut: 0.5, colors: ["#ffffff", "#fff3c4"] },
  },
  {
    id: "glitter-fall",
    title: "Glitter fall",
    category: "sparkles",
    params: { mode: "stream", emitter: "area", count: 160, speedMin: 20, speedMax: 50, direction: 90, spread: 30, gravity: 30, drag: 0.4, turbulence: 50, spin: 120, lifeMin: 2.5, lifeMax: 4, look: "sparkle", sizeMin: 3, sizeMax: 7, fadeIn: 0.25, fadeOut: 0.4, colors: ["#ffffff", ...GOLD] },
  },
  {
    id: "firework-sparkle",
    title: "Firework sparkle",
    category: "sparkles",
    params: { mode: "burst", emitter: "point", ex: 0, ey: -50, bursts: [0.05, 0.5], count: 240, speedMin: 120, speedMax: 260, direction: 0, spread: 360, gravity: 120, drag: 1.4, turbulence: 0, spin: 90, lifeMin: 1.2, lifeMax: 1.8, look: "sparkle", sizeMin: 4, sizeMax: 8, fadeIn: 0, fadeOut: 0.6, glow: true, colors: ["#ffffff", "#ffd166", "#ff8fab", "#8ecae6"] },
  },
  {
    id: "magic-dust",
    title: "Magic dust swirl",
    category: "sparkles",
    params: { mode: "stream", emitter: "ring", ex: 0, ey: 0, ew: 110, count: 200, speedMin: 5, speedMax: 20, direction: 0, spread: 360, gravity: 0, drag: 0.6, turbulence: 20, swirl: 1.1, spin: 0, lifeMin: 2, lifeMax: 3, look: "dot", sizeMin: 1.5, sizeMax: 3, glow: true, fadeIn: 0.3, fadeOut: 0.5, colors: ["#c77dff", "#80ffdb", "#ffffff"] },
  },

  /* ---------- Fire ---------- */
  {
    id: "campfire",
    title: "Campfire",
    category: "fire",
    params: { mode: "stream", ...bottomLine(140, 120), count: 320, speedMin: 60, speedMax: 140, direction: -90, spread: 25, gravity: -60, drag: 0.6, turbulence: 80, turbulenceScale: 60, spin: 0, lifeMin: 0.8, lifeMax: 1.6, look: "dot", sizeMin: 8, sizeMax: 18, sizeOverLife: "shrink", opacityMin: 0.5, opacityMax: 0.9, fadeIn: 0.1, fadeOut: 0.6, colors: FIRE },
  },
  {
    id: "rising-embers",
    title: "Rising embers",
    category: "fire",
    params: { mode: "stream", ...bottomLine(200, 360), count: 90, speedMin: 30, speedMax: 80, direction: -90, spread: 30, gravity: -20, drag: 0.3, turbulence: 60, turbulenceScale: 100, spin: 0, lifeMin: 3, lifeMax: 4, look: "dot", sizeMin: 1.5, sizeMax: 3.5, glow: true, fadeIn: 0.2, fadeOut: 0.5, colors: ["#ffd166", "#ff9f1c", "#ff6b35"] },
  },
  {
    id: "candle-flame",
    title: "Candle flame",
    category: "fire",
    params: { mode: "stream", emitter: "point", ex: 0, ey: 60, count: 120, speedMin: 30, speedMax: 60, direction: -90, spread: 10, gravity: -80, drag: 0.8, turbulence: 25, turbulenceScale: 40, spin: 0, lifeMin: 0.5, lifeMax: 0.9, look: "dot", sizeMin: 6, sizeMax: 12, sizeOverLife: "shrink", opacityMin: 0.5, opacityMax: 0.9, fadeIn: 0.1, fadeOut: 0.6, colors: FIRE },
  },
  {
    id: "torch-sparks",
    title: "Torch with sparks",
    category: "fire",
    params: { mode: "stream", emitter: "point", ex: 0, ey: 80, count: 80, speedMin: 120, speedMax: 240, direction: -90, spread: 50, gravity: 200, drag: 0.4, turbulence: 30, spin: 0, lifeMin: 0.8, lifeMax: 1.4, look: "streak", sizeMin: 1.5, sizeMax: 3, glow: true, fadeIn: 0, fadeOut: 0.5, colors: ["#fff3b0", "#ffd166", "#ff9f1c"] },
  },

  /* ---------- Snow ---------- */
  {
    id: "gentle-snow",
    title: "Gentle snow",
    category: "snow",
    params: { mode: "stream", emitter: "area", count: 150, speedMin: 15, speedMax: 35, direction: 90, spread: 30, gravity: 10, drag: 0.3, turbulence: 25, turbulenceScale: 160, spin: 0, lifeMin: 3, lifeMax: 4, look: "dot", sizeMin: 1.5, sizeMax: 4, fadeIn: 0.3, fadeOut: 0.3, colors: SNOW },
  },
  {
    id: "blizzard",
    title: "Blizzard",
    category: "snow",
    params: { mode: "stream", emitter: "area", count: 500, speedMin: 80, speedMax: 160, direction: 20, spread: 20, gravity: 20, wind: 180, gust: 0.6, drag: 0.5, turbulence: 120, turbulenceScale: 120, spin: 0, lifeMin: 1.5, lifeMax: 2.5, look: "dot", sizeMin: 1, sizeMax: 3, fadeIn: 0.2, fadeOut: 0.3, colors: SNOW },
  },
  {
    id: "snow-globe",
    title: "Snow globe swirl",
    category: "snow",
    params: { mode: "stream", emitter: "area", ex: 0, ey: 0, count: 260, speedMin: 5, speedMax: 20, spread: 360, gravity: 15, drag: 0.6, turbulence: 30, swirl: 0.6, spin: 0, lifeMin: 3, lifeMax: 4, look: "dot", sizeMin: 2, sizeMax: 5, fadeIn: 0.3, fadeOut: 0.3, colors: SNOW },
  },

  /* ---------- Stars ---------- */
  {
    id: "night-sky",
    title: "Twinkling night sky",
    category: "stars",
    params: { mode: "stream", emitter: "area", count: 180, speedMin: 0, speedMax: 0, gravity: 0, drag: 0, turbulence: 0, spin: 0, lifeMin: 2, lifeMax: 4, look: "dot", sizeMin: 1, sizeMax: 3, sizeOverLife: "pulse", fadeIn: 0.45, fadeOut: 0.45, colors: ["#ffffff", "#cfe3ff", "#fff4d6"] },
  },
  {
    id: "starfield-warp",
    title: "Starfield warp",
    category: "stars",
    params: { mode: "stream", emitter: "point", ex: 0, ey: 0, count: 260, speedMin: 40, speedMax: 120, direction: 0, spread: 360, gravity: 0, drag: -0.9, turbulence: 0, spin: 0, lifeMin: 1.5, lifeMax: 2.5, look: "streak", sizeMin: 1, sizeMax: 3, sizeOverLife: "grow", fadeIn: 0.5, fadeOut: 0.05, colors: ["#ffffff", "#cfe3ff"] },
  },
  {
    id: "shooting-stars",
    title: "Shooting stars",
    category: "stars",
    params: { mode: "burst", ...topLine, ey: -170, bursts: [0.1, 0.45, 0.8], count: 3, speedMin: 380, speedMax: 520, direction: 35, spread: 6, gravity: 0, drag: 0, turbulence: 0, spin: 0, lifeMin: 0.8, lifeMax: 1, look: "streak", sizeMin: 2, sizeMax: 3, glow: true, fadeIn: 0.1, fadeOut: 0.5, colors: ["#ffffff"] },
  },

  /* ---------- Sakura ---------- */
  {
    id: "falling-petals",
    title: "Falling petals",
    category: "sakura",
    params: { mode: "stream", emitter: "area", count: 70, speedMin: 25, speedMax: 50, direction: 100, spread: 30, gravity: 15, wind: 20, gust: 0.5, drag: 0.4, turbulence: 40, spin: 120, lifeMin: 3, lifeMax: 4, look: "petal", sizeMin: 8, sizeMax: 12, fadeIn: 0.25, fadeOut: 0.3, colors: SAKURA },
  },
  {
    id: "petal-breeze",
    title: "Petal breeze",
    category: "sakura",
    params: { mode: "stream", emitter: "area", count: 90, speedMin: 60, speedMax: 110, direction: 10, spread: 25, gravity: 10, wind: 120, gust: 0.7, drag: 0.5, turbulence: 70, spin: 220, lifeMin: 2, lifeMax: 3, look: "petal", sizeMin: 7, sizeMax: 11, fadeIn: 0.2, fadeOut: 0.3, colors: SAKURA },
  },

  /* ---------- Shapes ---------- */
  {
    id: "text-assemble",
    title: "Text assemble",
    category: "shapes",
    params: { mode: "shape", source: textSource("HELLO"), density: 5, scatter: "random", stagger: "random", overshoot: true, shimmer: 0.3, dissolveForce: "turbulence", look: "dot", sizeMin: 2.2, sizeMax: 3.2, colors: ["#ffffff"] },
  },
  {
    id: "logo-assemble",
    title: "Logo assemble",
    category: "shapes",
    needsLogo: true,
    params: { mode: "shape", source: textSource("LOGO"), density: 5, scatter: "edges", stagger: "radial", overshoot: true, shimmer: 0.2, dissolveForce: "wind", look: "dot", sizeMin: 2.4, sizeMax: 3.2, colorMode: "source", colors: ["#ffffff"] },
  },
  {
    id: "text-explode",
    title: "Text explode",
    category: "shapes",
    params: { mode: "shape", source: textSource("BOOM"), density: 5, scatter: "center", stagger: "radial", overshoot: false, shimmer: 0.2, dissolveForce: "explode", gather: 0.3, hold: 0.35, dissolve: 0.35, look: "square", sizeMin: 2.5, sizeMax: 3.5, colors: ["#ffd166", "#ff6b35", "#ffffff"] },
  },
  {
    id: "logo-dissolve",
    title: "Logo dissolve",
    category: "shapes",
    needsLogo: true,
    params: { mode: "shape", shapeMode: "dissolveOnly", source: textSource("LOGO"), density: 4, stagger: "sweep", sweepAngle: 0, shimmer: 0.1, dissolveForce: "wind", look: "square", sizeMin: 2.5, sizeMax: 3.5, colorMode: "source", colors: ["#ffffff"] },
  },
  // Together the shape presets show every option: each scatter, order, dissolve,
  // play mode, particle, size-over-life and colour mode, plus glow and multi-line text.
  {
    id: "vortex-title",
    title: "Vortex title",
    category: "shapes",
    params: { mode: "shape", source: textSource("VORTEX", { font: GROTESK, size: 90 }), density: 5, scatter: "vortex", stagger: "radial", overshoot: true, shimmer: 0.25, dissolveForce: "turbulence", look: "dot", sizeMin: 2, sizeMax: 3, sizeOverLife: "grow", glow: true, colorMode: "gradient", colors: ["#c77dff", "#80ffdb"], seed: 21 },
  },
  {
    id: "letter-rain",
    title: "Letter rain",
    category: "shapes",
    params: { mode: "shape", source: textSource("RAIN"), density: 6, scatter: "rain", stagger: "sweep", sweepAngle: 0, overshoot: false, shimmer: 0.2, dissolveForce: "gravity", look: "square", sizeMin: 3, sizeMax: 4, colors: ["#8ecae6", "#219ebc", "#ffffff"] },
  },
  {
    id: "sweep-reveal",
    title: "Sweep reveal",
    category: "shapes",
    params: { mode: "shape", shapeMode: "gatherOnly", gather: 0.45, hold: 0.45, dissolve: 0.1, source: textSource("REVEAL", { font: SERIF, size: 90 }), density: 5, scatter: "edges", stagger: "sweep", sweepAngle: 90, overshoot: false, shimmer: 0.2, dissolveForce: "wind", look: "dot", sizeMin: 2.4, sizeMax: 3.2, colorMode: "gradient", colors: ["#ffd166", "#ef476f"] },
  },
  {
    id: "confetti-word",
    title: "Confetti word",
    category: "shapes",
    params: { mode: "shape", source: textSource("YAY!", { size: 130 }), density: 7, scatter: "center", stagger: "random", overshoot: true, shimmer: 0.3, dissolveForce: "explode", look: "confetti", spin: 300, sizeMin: 5, sizeMax: 8, colors: CONFETTI },
  },
  {
    id: "sakura-bloom",
    title: "Sakura bloom",
    category: "shapes",
    params: { mode: "shape", source: textSource("BLOOM", { font: SERIF, size: 100 }), density: 7, scatter: "random", stagger: "radial", overshoot: false, shimmer: 0.3, dissolveForce: "wind", wind: 40, gust: 0.6, look: "petal", spin: 140, sizeMin: 6, sizeMax: 9, colors: SAKURA },
  },
  {
    id: "sparkle-name",
    title: "Sparkle name",
    category: "shapes",
    params: { mode: "shape", shapeMode: "gatherOnly", gather: 0.4, hold: 0.5, dissolve: 0.1, source: textSource("STAR", { font: DOTO, size: 120 }), density: 7, scatter: "random", stagger: "random", overshoot: false, shimmer: 0.8, dissolveForce: "turbulence", look: "sparkle", spin: 60, sizeMin: 6, sizeMax: 9, sizeOverLife: "pulse", glow: true, colors: GOLD },
  },
  {
    id: "warp-in",
    title: "Warp in",
    category: "shapes",
    params: { mode: "shape", source: textSource("WARP", { font: MONO, size: 110 }), density: 6, scatter: "center", stagger: "radial", overshoot: false, shimmer: 0, dissolveForce: "explode", look: "streak", sizeMin: 2, sizeMax: 3, colors: ["#ffffff", "#cfe3ff", "#8ecae6"] },
  },
  {
    id: "ember-text",
    title: "Ember text",
    category: "shapes",
    params: { mode: "shape", source: textSource("FIRE"), density: 6, scatter: "rain", stagger: "random", overshoot: false, shimmer: 0.5, dissolveForce: "turbulence", gravity: -140, look: "dot", sizeMin: 2.5, sizeMax: 4, sizeOverLife: "shrink", glow: true, colors: FIRE },
  },
  {
    id: "snow-letters",
    title: "Snow letters",
    category: "shapes",
    params: { mode: "shape", shapeMode: "dissolveOnly", source: textSource("SNOW"), density: 6, stagger: "sweep", sweepAngle: 270, shimmer: 0.2, dissolveForce: "gravity", look: "dot", sizeMin: 2, sizeMax: 3.5, colors: SNOW },
  },
  {
    id: "two-lines",
    title: "Two lines",
    category: "shapes",
    params: { mode: "shape", source: textSource("HELLO\nWORLD", { font: MONO, size: 70, letterSpacing: 10, weight: 700 }), density: 5, scatter: "edges", stagger: "sweep", sweepAngle: 180, overshoot: true, shimmer: 0.2, dissolveForce: "wind", look: "square", sizeMin: 2.5, sizeMax: 3.2, colors: ["#ffffff"] },
  },
  {
    id: "neon-sign",
    title: "Neon sign",
    category: "shapes",
    params: { mode: "shape", source: textSource("NEON", { font: DOTO, size: 120 }), density: 6, scatter: "random", stagger: "radial", overshoot: false, shimmer: 0.6, dissolveForce: "wind", look: "square", sizeMin: 2.5, sizeMax: 3.5, glow: true, colorMode: "gradient", colors: ["#ff4d6d", "#4d96ff"] },
  },
  {
    id: "pixel-burst",
    title: "Pixel burst",
    category: "shapes",
    params: { mode: "shape", source: textSource("PIXEL", { size: 100 }), density: 4, scatter: "random", stagger: "random", overshoot: false, shimmer: 0, dissolveForce: "explode", look: "square", sizeMin: 3, sizeMax: 3.5, colors: ["#ffffff", "#3bceac"] },
  },
];

export function presetLayer(preset: SimPreset): Layer {
  return makeLayer("sim", { name: preset.title, params: { ...preset.params, preset: preset.id } });
}

/**
 * Reset: back to the preset the layer came from (or the defaults), keeping the
 * layer's text or logo and its dot spacing, so an upload is never lost.
 */
export function resetSimParams(q: SimParams): SimParams {
  const preset = SIM_PRESETS.find((p) => p.id === q.preset);
  const base: SimParams = preset ? { ...defaultSimParams(), ...preset.params, preset: preset.id } : defaultSimParams();
  return { ...base, source: q.source, density: q.density };
}
