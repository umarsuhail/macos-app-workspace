/**
 * Opening a scene in Dotmotion from another app (native-kit's animation
 * components use it for "Open in Dotmotion").
 *
 * Inside the desktop, the scene waits in sessionStorage while the window
 * opens; if Dotmotion is already open it picks the scene up from an event.
 * On its own, it opens /apps/dotmotion with the scene in the #s= share link.
 */
import { openApp } from "../../../lib/open-app";
import { MOTION_CANVAS } from "./kit";
import { presetLayer, SIM_PRESETS } from "./sim/presets";
import { encodeScene } from "./store";
import type { Layer, Scene } from "./types";

export const OPEN_SCENE_EVENT = "dotmotion:open-scene";
const INBOX = "dotmotion:inbox";

export type SceneOptions = { name?: string; text?: string; font?: string; weight?: number; colors?: string[]; background?: string };

/** A Dotmotion scene with one Simulation layer made from a preset. */
export function sceneFromPreset(presetId: string, o: SceneOptions = {}): Scene | null {
  const preset = SIM_PRESETS.find((p) => p.id === presetId);
  if (!preset) return null;
  const layer = presetLayer(preset) as Extract<Layer, { type: "sim" }>;
  const q = layer.params;
  if (o.colors?.length) {
    q.colors = o.colors;
    if (q.colorMode === "source") q.colorMode = "palette";
  }
  if (q.mode === "shape" && q.source.kind === "text")
    q.source = { ...q.source, text: o.text ?? q.source.text, font: o.font ?? q.source.font, weight: o.weight ?? q.source.weight };
  return {
    ...MOTION_CANVAS,
    name: o.name ?? preset.title,
    background: o.background ?? "#050505",
    transparent: false,
    radius: 48,
    layers: [layer],
  };
}

/** Opens Dotmotion with this scene. */
export function openInDotmotion(scene: Scene) {
  try {
    sessionStorage.setItem(INBOX, JSON.stringify(scene));
  } catch {
    // storage blocked: an already-open Dotmotion still gets the event
  }
  window.dispatchEvent(new CustomEvent<Scene>(OPEN_SCENE_EVENT, { detail: scene }));
  if (!openApp("dotmotion")) window.open(`/apps/dotmotion#s=${encodeScene(scene)}`, "_blank", "noopener");
}

/** The scene another app sent, once. */
export function takeSentScene(): Scene | null {
  try {
    const raw = sessionStorage.getItem(INBOX);
    sessionStorage.removeItem(INBOX);
    const s = raw ? (JSON.parse(raw) as Scene) : null;
    return s && Array.isArray(s.layers) && s.width > 0 ? s : null;
  } catch {
    return null;
  }
}
