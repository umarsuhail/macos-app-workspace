"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { defaultScene, makeLayer, newId, TEMPLATES } from "./scene";
import type { Layer, LayerType, Scene } from "./types";

type State = {
  scene: Scene;
  selectedId: string | null;
  playing: boolean;
  /** Current phase 0–1, used when paused / scrubbing. */
  phase: number;
  exportOpen: boolean;

  setScene: (s: Scene) => void;
  patchScene: (p: Partial<Scene>) => void;
  loadTemplate: (id: string) => void;
  addLayer: (type: LayerType) => void;
  /** Adds a ready-made layer (e.g. an effect preset) on top and selects it. */
  addLayerWith: (layer: Layer) => void;
  patchLayer: (id: string, p: Partial<Layer>) => void;
  patchParams: (id: string, p: Record<string, unknown>) => void;
  removeLayer: (id: string) => void;
  duplicateLayer: (id: string) => void;
  moveLayer: (id: string, dir: -1 | 1) => void;
  select: (id: string | null) => void;
  setPlaying: (v: boolean) => void;
  setPhase: (v: number) => void;
  setExportOpen: (v: boolean) => void;
};

const mapLayer = (s: Scene, id: string, fn: (l: Layer) => Layer): Scene => ({
  ...s,
  layers: s.layers.map((l) => (l.id === id ? fn(l) : l)),
});

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const initial = defaultScene();
      return {
      scene: initial,
      selectedId: initial.layers.at(-1)?.id ?? null,
      playing: true,
      phase: 0,
      exportOpen: false,

      setScene: (scene) => set({ scene, selectedId: scene.layers.at(-1)?.id ?? null }),
      patchScene: (p) => set({ scene: { ...get().scene, ...p } }),
      loadTemplate: (id) => {
        const t = TEMPLATES.find((x) => x.id === id);
        if (t) get().setScene(t.make());
      },
      addLayer: (type) => {
        const layer = makeLayer(type);
        set({ scene: { ...get().scene, layers: [...get().scene.layers, layer] }, selectedId: layer.id });
      },
      addLayerWith: (layer) => set({ scene: { ...get().scene, layers: [...get().scene.layers, layer] }, selectedId: layer.id }),
      patchLayer: (id, p) => set({ scene: mapLayer(get().scene, id, (l) => ({ ...l, ...p }) as Layer) }),
      patchParams: (id, p) =>
        set({ scene: mapLayer(get().scene, id, (l) => ({ ...l, params: { ...l.params, ...p } }) as Layer) }),
      removeLayer: (id) => {
        const layers = get().scene.layers.filter((l) => l.id !== id);
        set({ scene: { ...get().scene, layers }, selectedId: layers.at(-1)?.id ?? null });
      },
      duplicateLayer: (id) => {
        const s = get().scene;
        const i = s.layers.findIndex((l) => l.id === id);
        if (i < 0) return;
        const copy = { ...structuredClone(s.layers[i]), id: newId(), name: `${s.layers[i].name} copy` } as Layer;
        const layers = [...s.layers];
        layers.splice(i + 1, 0, copy);
        set({ scene: { ...s, layers }, selectedId: copy.id });
      },
      moveLayer: (id, dir) => {
        const s = get().scene;
        const i = s.layers.findIndex((l) => l.id === id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= s.layers.length) return;
        const layers = [...s.layers];
        [layers[i], layers[j]] = [layers[j], layers[i]];
        set({ scene: { ...s, layers } });
      },
      select: (selectedId) => set({ selectedId }),
      setPlaying: (playing) => set({ playing }),
      setPhase: (phase) => set({ phase }),
      setExportOpen: (exportOpen) => set({ exportOpen }),
    };
    },
    {
      name: "dotmotion-v1",
      storage: createJSONStorage(() => {
        try {
          localStorage.setItem("__dm", "1");
          localStorage.removeItem("__dm");
          return localStorage;
        } catch {
          // storage blocked — keep the session in memory only
          const mem = new Map<string, string>();
          return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) };
        }
      }),
      partialize: (s) => ({ scene: s.scene, selectedId: s.selectedId }),
    }
  )
);

/* ---------- Share links: the scene lives in the URL hash ---------- */

export function encodeScene(s: Scene) {
  const json = JSON.stringify(s);
  return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeScene(hash: string): Scene | null {
  try {
    const b64 = hash.replace(/-/g, "+").replace(/_/g, "/");
    const s = JSON.parse(decodeURIComponent(escape(atob(b64)))) as Scene;
    return Array.isArray(s.layers) && s.width > 0 ? s : null;
  } catch {
    return null;
  }
}
