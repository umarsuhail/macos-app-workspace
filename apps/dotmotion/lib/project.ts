/** Scene files, the saved-scenes library and sprite-sheet layout. Pure, so it can be tested. */
import type { LayerType, Scene } from "./types";

const FILE_VERSION = 1;
const LAYER_TYPES: LayerType[] = ["particles", "dotText", "dotRing", "ripple", "bars", "dotGrid", "shape", "sim"];

export const sceneFile = (scene: Scene) => JSON.stringify({ dotmotion: FILE_VERSION, scene }, null, 2);

/** Reads a .dotmotion.json file, or a bare scene as share links hold. Throws with a reason. */
export function parseSceneFile(text: string): Scene {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Error("That file isn't a Dotmotion scene. It isn't valid JSON."); }
  const wrapper = (data && typeof data === "object" ? data : {}) as { dotmotion?: unknown; scene?: unknown };
  if (typeof wrapper.dotmotion === "number" && wrapper.dotmotion > FILE_VERSION) throw new Error("That scene was made by a newer version of Dotmotion.");
  const scene = (wrapper.scene ?? data) as Partial<Scene> | null;
  if (!scene || typeof scene !== "object" || !Array.isArray(scene.layers)) throw new Error("That file isn't a Dotmotion scene.");
  const positive = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0;
  if (!positive(scene.width) || !positive(scene.height)) throw new Error("That scene has no size, so it can't be opened.");
  if (!positive(scene.duration) || !positive(scene.fps)) throw new Error("That scene has no length or frame rate, so it can't be opened.");
  for (const layer of scene.layers as unknown[]) {
    const item = (layer && typeof layer === "object" ? layer : {}) as { id?: unknown; type?: unknown; params?: unknown };
    if (typeof item.id !== "string" || !item.params || typeof item.params !== "object") throw new Error("A layer in that scene is damaged, so it can't be opened.");
    if (!LAYER_TYPES.includes(item.type as LayerType)) throw new Error(`That scene has a "${String(item.type)}" layer, which this version of Dotmotion doesn't know.`);
  }
  return scene as Scene;
}

/* The library of saved scenes, newest first */

export type SavedScene = { id: string; name: string; savedAt: number; scene: Scene };

export function upsertSaved(list: SavedScene[], scene: Scene, now: number, id?: string): SavedScene[] {
  const entry: SavedScene = { id: id ?? crypto.randomUUID(), name: scene.name || "Untitled", savedAt: now, scene };
  return [entry, ...list.filter(item => item.id !== entry.id)];
}

export const removeSaved = (list: SavedScene[], id: string) => list.filter(item => item.id !== id);

/* Sprite sheets */

export function spriteLayout(frames: number, frameWidth: number, frameHeight: number, maxWidth = 4096) {
  const cols = Math.max(1, Math.min(frames, Math.floor(maxWidth / frameWidth)));
  const rows = Math.ceil(frames / cols);
  return { cols, rows, width: cols * frameWidth, height: rows * frameHeight };
}

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "animation";

/** The JSON-hash atlas that Phaser, PixiJS and TexturePacker read, with one animation. */
export function atlasJson(options: { name: string; frames: number; frameWidth: number; frameHeight: number; cols: number; fps: number; image: string }) {
  const { frames, frameWidth: w, frameHeight: h, cols, fps } = options;
  const base = slug(options.name);
  const names = Array.from({ length: frames }, (_, index) => `${base}-${String(index).padStart(3, "0")}`);
  const rows = Math.ceil(frames / cols);
  return {
    frames: Object.fromEntries(names.map((name, index) => [name, {
      frame: { x: (index % cols) * w, y: Math.floor(index / cols) * h, w, h },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w, h },
      sourceSize: { w, h },
      duration: Math.round(1000 / fps),
    }])),
    animations: { [base]: names },
    meta: { app: "Dotmotion", version: "1", image: options.image, format: "RGBA8888", size: { w: cols * w, h: rows * h }, scale: "1", frameRate: fps },
  };
}
