"use client";
import { useEffect, useRef, useState } from "react";
import { drawScene } from "../lib/render";
import { LAYER_INFO, TEMPLATES } from "../lib/scene";
import { presetLayer, SIM_CATEGORIES, SIM_PRESETS, type SimCategory } from "../lib/sim/presets";
import { useStore } from "../lib/store";
import type { LayerType, Scene } from "../lib/types";
import { cx, IconButton, Icons, Segmented } from "./controls";

export function Thumb({ scene }: { scene: Scene }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const s = 120 / Math.max(scene.width, scene.height);
    c.width = Math.round(scene.width * s * 2);
    c.height = Math.round(scene.height * s * 2);
    drawScene(ctx, scene, 0.3, s * 2);
  }, [scene]);
  return <canvas ref={ref} aria-hidden="true" className="h-full w-full object-contain" />;
}

const templateScenes = TEMPLATES.map((t) => ({ ...t, scene: t.make() }));

export function Templates() {
  const load = useStore((s) => s.loadTemplate);
  const current = useStore((s) => s.scene.name);
  return (
    <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
      {templateScenes.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => load(t.id)}
          className={cx(
            "group grid cursor-pointer gap-1.5 rounded-2xl border p-2 text-left transition-colors",
            current === t.scene.name ? "border-fg" : "border-line hover:border-muted"
          )}
        >
          <span className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-[#050505]">
            <Thumb scene={t.scene} />
          </span>
          <span className="truncate px-1 font-mono text-[10px] uppercase tracking-wider text-muted group-hover:text-fg">
            {t.title}
          </span>
        </button>
      ))}
    </div>
  );
}

const presetThumbs = SIM_PRESETS.map((p) => ({
  ...p,
  scene: { ...TEMPLATES[0].make(), name: p.title, background: "#050505", layers: [presetLayer(p)] } as Scene,
}));

/** Ready-tuned Simulation layers: clicking one adds it to the current scene. */
export function Effects() {
  const add = useStore((s) => s.addLayerWith);
  const [category, setCategory] = useState<SimCategory | "all">("all");
  const shown = presetThumbs.filter((p) => category === "all" || p.category === category);
  return (
    <div className="grid gap-3">
      <Segmented label="Category" value={category} options={SIM_CATEGORIES} onChange={setCategory} />
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
        {shown.map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.needsLogo ? `${p.title} — upload your logo in the layer settings` : p.title}
            onClick={() => {
              const layer = presetLayer(p);
              // logo presets open with the upload box (their thumbnail spells "LOGO")
              if (p.needsLogo && layer.type === "sim")
                layer.params = { ...layer.params, source: { kind: "logo", name: "", size: 220, ignoreBackground: false, data: "" } };
              add(layer);
            }}
            className="group grid cursor-pointer gap-1.5 rounded-2xl border border-line p-2 text-left transition-colors hover:border-muted"
          >
            <span className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-[#050505]">
              <Thumb scene={p.scene} />
            </span>
            <span className="truncate px-1 font-mono text-[10px] uppercase tracking-wider text-muted group-hover:text-fg">
              {p.title}
              {p.needsLogo ? " ·" : ""}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Layers() {
  const layers = useStore((s) => s.scene.layers);
  const selectedId = useStore((s) => s.selectedId);
  const select = useStore((s) => s.select);
  const patchLayer = useStore((s) => s.patchLayer);
  const move = useStore((s) => s.moveLayer);
  const dup = useStore((s) => s.duplicateLayer);
  const remove = useStore((s) => s.removeLayer);

  if (!layers.length) return <p className="px-1 text-sm text-muted">No layers yet — add one below.</p>;

  return (
    <ul className="grid gap-1" aria-label="Layers (top layer first)">
      {[...layers].reverse().map((l, ri) => {
        const i = layers.length - 1 - ri;
        const active = l.id === selectedId;
        return (
          <li
            key={l.id}
            className={cx(
              "group flex min-w-0 items-center gap-0.5 rounded-2xl border pl-1 pr-1 transition-colors",
              active ? "border-fg bg-panel-2" : "border-transparent hover:bg-panel-2"
            )}
          >
            <IconButton label={l.visible ? "Hide layer" : "Show layer"} onClick={() => patchLayer(l.id, { visible: !l.visible })}>
              {l.visible ? <Icons.Eye /> : <Icons.EyeOff />}
            </IconButton>
            <button
              type="button"
              onClick={() => select(l.id)}
              aria-current={active ? "true" : undefined}
              className={cx("min-w-0 flex-1 cursor-pointer truncate py-2 text-left text-sm", !l.visible && "text-muted line-through")}
            >
              {l.name}
              <span className="ml-2 hidden font-mono text-[9px] uppercase tracking-wider text-muted @6xl:inline">{LAYER_INFO[l.type].label}</span>
            </button>
            <span className={cx("flex", active ? "opacity-100" : "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100")}>
              <IconButton label="Move up" onClick={() => move(l.id, 1)} disabled={i === layers.length - 1}>
                <Icons.Up />
              </IconButton>
              <IconButton label="Move down" onClick={() => move(l.id, -1)} disabled={i === 0}>
                <Icons.Down />
              </IconButton>
              <IconButton label="Duplicate" onClick={() => dup(l.id)}>
                <Icons.Copy />
              </IconButton>
              <IconButton label="Delete" onClick={() => remove(l.id)}>
                <Icons.Trash />
              </IconButton>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function AddLayer() {
  const add = useStore((s) => s.addLayer);
  return (
    <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-1.5">
      {(Object.keys(LAYER_INFO) as LayerType[]).map((t) => (
        <button
          key={t}
          type="button"
          title={LAYER_INFO[t].hint}
          aria-label={`Add ${LAYER_INFO[t].label} layer`}
          onClick={() => add(t)}
          className="flex min-w-0 cursor-pointer items-center gap-1.5 truncate rounded-2xl border border-line px-2.5 py-2 text-left font-mono text-[10px] uppercase tracking-wider text-muted transition-colors hover:border-fg hover:text-fg"
        >
          <Icons.Plus />
          {LAYER_INFO[t].label}
        </button>
      ))}
    </div>
  );
}
