/**
 * The bridge to native-kit's animation components: Dotmotion's Simulation
 * presets as live-runtime configs. The design system runs these through the
 * same engine as the editor, so a preset tuned here changes there too.
 *
 * Bundled into the installable kit file by scripts/build-kit-motion.ts.
 */
import type { LiveConfig } from "./sim/live/core";
import { clampSimParams, defaultSimParams } from "./sim/params";
import { SIM_PRESETS, type SimCategory } from "./sim/presets";

/** The canvas every preset was tuned on (see presets.ts). */
export const MOTION_CANVAS = { width: 400, height: 400, duration: 4, fps: 30 } as const;

export type MotionPreset = {
  id: string;
  title: string;
  category: SimCategory;
  /** Shape presets draw text; this is the text they were tuned with. */
  text?: string;
  font?: string;
  weight?: number;
};

const presets = SIM_PRESETS.filter((p) => !p.needsLogo);

export const MOTION_PRESETS: MotionPreset[] = presets.map((p) => {
  const q = { ...defaultSimParams(), ...p.params };
  const src = q.mode === "shape" && q.source.kind === "text" ? q.source : null;
  return { id: p.id, title: p.title, category: p.category, ...(src ? { text: src.text, font: src.font, weight: src.weight } : null) };
});

/** A live-runtime config for a preset, transparent and edge to edge. Null for unknown ids. */
export function motionConfig(id: string): LiveConfig | null {
  const p = presets.find((x) => x.id === id);
  if (!p) return null;
  return {
    ...MOTION_CANVAS,
    background: null,
    radius: 0,
    layer: { x: 0, y: 0, opacity: 1 },
    params: clampSimParams({ ...defaultSimParams(), ...p.params, preset: p.id }),
  };
}
