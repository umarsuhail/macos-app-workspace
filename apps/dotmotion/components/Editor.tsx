"use client";
import { useEffect, useRef, useState } from "react";
import { clock } from "../lib/clock";
import { decodeScene, encodeScene, useStore } from "../lib/store";
import { OPEN_SCENE_EVENT, takeSentScene } from "../lib/link";
import { cx, IconButton, Icons, Section } from "./controls";
import { ExportDialog } from "./ExportDialog";
import { Library } from "./Library";
import { LayerSettings, SceneSettings } from "./Inspector";
import { AddLayer, Effects, Layers, Templates } from "./Sidebar";
import { Stage, Timeline } from "./Stage";

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-7 grid-cols-3 gap-[3px] p-[5px]" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className={cx("rounded-full", i === 4 ? "bg-accent" : "bg-fg")} />
        ))}
      </span>
      <span className="font-dot text-[22px] font-black uppercase leading-none tracking-wide">Dotmotion</span>
    </div>
  );
}

export function Editor() {
  const scene = useStore((s) => s.scene);
  const selectedId = useStore((s) => s.selectedId);
  const setScene = useStore((s) => s.setScene);
  const setExportOpen = useStore((s) => s.setExportOpen);
  const playing = useStore((s) => s.playing);
  const setPlaying = useStore((s) => s.setPlaying);
  const setPhase = useStore((s) => s.setPhase);
  const [tab, setTab] = useState<"layer" | "canvas">("layer");
  const [copied, setCopied] = useState(false);
  const undo = useStore((s) => s.undo);
  const redo = useStore((s) => s.redo);
  const canUndo = useStore((s) => s.history.past.length > 0);
  const canRedo = useStore((s) => s.history.future.length > 0);
  const [saveRequest, setSaveRequest] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const layer = scene.layers.find((l) => l.id === selectedId) ?? null;
  const [layersPosition, setLayersPosition] = useState<{ x: number; y: number } | null>(null);
  const layersPanelRef = useRef<HTMLElement>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; x: number; y: number } | null>(null);

  // Open a shared link (#s=…), or a scene another app sent (native-kit's "Open in Dotmotion")
  useEffect(() => {
    const m = window.location.hash.match(/^#s=(.+)$/);
    const s = takeSentScene() ?? (m && decodeScene(m[1]));
    if (s) setScene(s);
    const onSent = () => {
      const sent = takeSentScene();
      if (sent) setScene(sent);
    };
    window.addEventListener(OPEN_SCENE_EVENT, onSent);
    return () => window.removeEventListener(OPEN_SCENE_EVENT, onSent);
  }, [setScene]);

  // Keyboard shortcuts work only while this window has focus, so other apps keep their keys.
  // Fields keep their own keys, including their own undo.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (e.defaultPrevented || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable || t.closest("dialog")) return;
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();
    const state = useStore.getState();
    const selected = state.scene.layers.find((l) => l.id === state.selectedId);
    const handled = () => e.preventDefault();
    if (mod && key === "z") { handled(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && key === "y") { handled(); redo(); return; }
    if (mod && key === "s") { handled(); setSaveRequest((n) => n + 1); return; }
    if (mod && key === "d" && selected) { handled(); state.duplicateLayer(selected.id); return; }
    if (mod || e.altKey) return;
    if (e.code === "Space") {
      if (t.tagName === "BUTTON") return;
      handled();
      if (playing) setPhase(clock.phase);
      setPlaying(!playing);
    } else if ((e.key === "Delete" || e.key === "Backspace") && selected) {
      handled(); state.removeLayer(selected.id);
    } else if (e.key.startsWith("Arrow") && selected && !["radio", "tab", "slider", "option", "menuitem"].includes(t.getAttribute("role") ?? "")) {
      const step = e.shiftKey ? 10 : 1;
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
      handled(); state.patchLayer(selected.id, { x: selected.x + dx, y: selected.y + dy });
    } else if ((e.key === "]" || e.key === "[") && selected) {
      handled(); state.moveLayer(selected.id, e.key === "]" ? 1 : -1);
    } else if (key === "h" && selected) {
      handled(); state.patchLayer(selected.id, { visible: !selected.visible });
    } else if (e.key === "," || e.key === ".") {
      // One frame back or forward, at the scene's frame rate
      handled();
      const frame = 1 / Math.max(1, Math.round(state.scene.duration * state.scene.fps));
      const from = playing ? clock.phase : state.phase;
      setPlaying(false);
      setPhase((((from + (e.key === "." ? frame : -frame)) % 1) + 1) % 1);
    } else if (e.key === "Home") {
      handled(); setPlaying(false); setPhase(0);
    } else if (e.key === "?") {
      handled(); setHelpOpen((open) => !open);
    } else if (e.key === "Escape" && helpOpen) {
      handled(); setHelpOpen(false);
    }
  };
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const bounds = root.getBoundingClientRect();
    setLayersPosition({ x: Math.max(12, Math.min(316, bounds.width - 292)), y: 84 });
  }, []);

  // Selecting a layer shows its settings
  const [shownId, setShownId] = useState(layer?.id);
  if (layer?.id !== shownId) {
    setShownId(layer?.id);
    if (layer) setTab("layer");
  }

  const startLayersDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || !layersPosition) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      ...layersPosition,
    };
  };
  const moveLayersPanel = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    const root = rootRef.current;
    const panel = layersPanelRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !root || !panel) return;
    const bounds = root.getBoundingClientRect();
    setLayersPosition({
      x: Math.max(0, Math.min(bounds.width - panel.offsetWidth, drag.x + event.clientX - drag.startX)),
      y: Math.max(0, Math.min(bounds.height - panel.offsetHeight, drag.y + event.clientY - drag.startY)),
    });
  };
  const stopLayersDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  return (
    <div ref={rootRef} tabIndex={-1} onKeyDown={onKeyDown} className="dm-app">
      <header className="flex items-center gap-4 border-b border-line px-4 py-3 @xl:px-5">
        <Logo />
        <span className="hidden font-mono text-[10px] uppercase tracking-[0.18em] text-muted @3xl:inline">Dot-matrix animation builder</span>
        <div className="ml-auto flex items-center gap-2">
          <span className="flex items-center">
            <IconButton label="Undo (Ctrl+Z / ⌘Z)" onClick={undo} disabled={!canUndo}><Icons.Undo /></IconButton>
            <IconButton label="Redo (Ctrl+Shift+Z / ⌘⇧Z)" onClick={redo} disabled={!canRedo}><Icons.Redo /></IconButton>
            <IconButton label="Keyboard shortcuts (?)" onClick={() => setHelpOpen((open) => !open)} active={helpOpen}><Icons.Keyboard /></IconButton>
          </span>
          <button
            type="button"
            onClick={async () => {
              // Shared links open the app on its own page in the workspace
              const url = `${location.origin}/apps/dotmotion#s=${encodeScene(scene)}`;
              try {
                await navigator.clipboard.writeText(url);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              } catch {}
            }}
            className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-line px-3.5 py-2 font-mono text-[10px] uppercase tracking-wider text-fg hover:border-fg @xl:flex"
          >
            {copied ? <Icons.Check /> : <Icons.Link />}
            {copied ? "Link copied" : "Share link"}
          </button>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="flex cursor-pointer items-center gap-2 rounded-full bg-accent px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-white hover:brightness-110"
          >
            <Icons.Download />
            Export
          </button>
        </div>
      </header>

      <div className="grid min-h-0 grid-cols-1 overflow-y-auto @5xl:grid-cols-[300px_minmax(0,1fr)_320px] @5xl:overflow-hidden">
        {/* Left: effects + templates */}
        <aside aria-label="Effects and templates" className="order-2 min-h-0 overflow-y-auto overflow-x-hidden border-line @5xl:order-1 @5xl:border-r">
          <Section title="My scenes">
            <Library saveRequest={saveRequest} />
          </Section>
          <Section title="Effects">
            <Effects />
          </Section>
          <Section title="Templates">
            <Templates />
          </Section>
        </aside>

        {/* Center: stage */}
        <main className="order-1 flex min-h-[420px] flex-col gap-3 p-3 @xl:p-4 @5xl:order-2 @5xl:min-h-0">
          <Stage />
          <Timeline />
        </main>

        {/* Right: inspector */}
        <aside aria-label="Settings" className="order-3 min-h-0 overflow-y-auto overflow-x-hidden border-line @5xl:border-l">
          <div role="tablist" aria-label="Settings" className="sticky top-0 z-10 flex gap-1 border-b border-line bg-bg/90 p-2 backdrop-blur">
            {(["layer", "canvas"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cx(
                  "flex-1 cursor-pointer rounded-full px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider",
                  tab === t ? "bg-fg text-bg" : "text-muted hover:text-fg"
                )}
              >
                {t === "layer" ? (layer ? layer.name : "Layer") : "Canvas"}
              </button>
            ))}
          </div>
          <div role="tabpanel">
            {tab === "canvas" ? (
              <SceneSettings />
            ) : layer ? (
              <LayerSettings key={layer.id} layer={layer} />
            ) : (
              <p className="p-4 text-sm text-muted">Select a layer to edit it, or add one on the left.</p>
            )}
          </div>
        </aside>
      </div>
      <section
        ref={layersPanelRef}
        aria-label="Layers"
        className="absolute z-30 grid max-h-[70vh] w-[280px] grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl"
        style={layersPosition ? { left: layersPosition.x, top: layersPosition.y } : undefined}
      >
        <button
          type="button"
          aria-label="Move layers panel"
          title="Drag to move layers panel"
          onPointerDown={startLayersDrag}
          onPointerMove={moveLayersPanel}
          onPointerUp={stopLayersDrag}
          onPointerCancel={stopLayersDrag}
          onKeyDown={(event) => {
            if (!layersPosition || !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
            event.preventDefault();
            const step = event.shiftKey ? 32 : 12;
            const delta = {
              ArrowUp: [0, -step],
              ArrowDown: [0, step],
              ArrowLeft: [-step, 0],
              ArrowRight: [step, 0],
            }[event.key];
            if (delta) {
              const root = rootRef.current;
              const panel = layersPanelRef.current;
              const bounds = root?.getBoundingClientRect();
              setLayersPosition({
                x: Math.max(0, Math.min((bounds?.width ?? Infinity) - (panel?.offsetWidth ?? 0), layersPosition.x + delta[0])),
                y: Math.max(0, Math.min((bounds?.height ?? Infinity) - (panel?.offsetHeight ?? 0), layersPosition.y + delta[1])),
              });
            }
          }}
          className="flex cursor-grab touch-none items-center justify-between border-b border-line px-4 py-3 text-left active:cursor-grabbing"
        >
          <span className="font-dot text-[15px] font-bold uppercase tracking-wide text-fg">Layers</span>
          <span aria-hidden="true" className="font-mono text-[9px] uppercase tracking-wider text-muted">Drag</span>
        </button>
        <div className="grid gap-3 overflow-y-auto p-3">
          <Layers />
          <AddLayer />
        </div>
      </section>
      {helpOpen ? <Shortcuts onClose={() => setHelpOpen(false)} /> : null}
      <ExportDialog />
    </div>
  );
}

const SHORTCUTS: [string, string][] = [
  ["Space", "Play or pause"],
  [", / .", "One frame back or forward"],
  ["Home", "Go to the start"],
  ["Ctrl+Z / ⌘Z", "Undo"],
  ["Ctrl+Shift+Z / ⌘⇧Z", "Redo"],
  ["Ctrl+S / ⌘S", "Save to My scenes"],
  ["Ctrl+D / ⌘D", "Duplicate the layer"],
  ["Delete", "Delete the layer"],
  ["Arrow keys", "Move the layer 1 px, 10 px with Shift"],
  ["[ / ]", "Move the layer down or up"],
  ["H", "Hide or show the layer"],
  ["?", "Show or hide this list"],
];

function Shortcuts({ onClose }: { onClose: () => void }) {
  return (
    <section aria-label="Keyboard shortcuts" className="absolute right-4 top-16 z-40 w-[300px] rounded-2xl border border-line bg-panel p-4 shadow-2xl">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-dot text-[15px] font-bold uppercase tracking-wide text-fg">Shortcuts</h3>
        <IconButton label="Close" onClick={onClose}><Icons.X /></IconButton>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
        {SHORTCUTS.map(([keys, what]) => (
          <div key={keys} className="contents">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-fg">{keys}</dt>
            <dd className="text-muted">{what}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
