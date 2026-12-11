"use client";
import { useEffect, useRef } from "react";
import { clock } from "../lib/clock";
import { drawScene } from "../lib/render";
import { useStore } from "../lib/store";
import { cx, Icons } from "./controls";
import { useFontsVersion } from "./FontPicker";

/** Live canvas preview. Renders straight from the engine, so it matches every export. */
export function Stage() {
  const scene = useStore((s) => s.scene);
  const playing = useStore((s) => s.playing);
  const phase = useStore((s) => s.phase);
  // A Google font that arrives redraws a paused frame with the right letters
  const fonts = useFontsVersion();
  const ref = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef(scene);
  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(scene.width * dpr);
    canvas.height = Math.round(scene.height * dpr);

    if (!playing) {
      clock.phase = phase;
      drawScene(ctx, scene, phase, dpr);
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const start = performance.now() - phase * scene.duration * 1000;
    const tick = (now: number) => {
      const s = sceneRef.current;
      const p = (((now - start) / 1000) % s.duration) / s.duration;
      clock.phase = p;
      drawScene(ctx, s, p, dpr);
      if (!reduce) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, phase, scene.width, scene.height, scene.duration, playing ? null : scene, fonts]);

  return (
    <div className="dm-dots relative grid min-h-0 flex-1 place-items-center overflow-hidden rounded-[28px] border border-line p-6">
      <div
        className={cx("relative max-h-full max-w-full", scene.transparent && "dm-checker rounded-[var(--r)]")}
        style={{ aspectRatio: `${scene.width} / ${scene.height}`, width: `min(100%, ${scene.width}px)`, "--r": `${scene.radius}px` } as React.CSSProperties}
      >
        <canvas
          ref={ref}
          role="img"
          aria-label={`Preview of ${scene.name}`}
          className="block h-full w-full"
          style={{ filter: "drop-shadow(0 20px 60px rgba(0,0,0,.6))" }}
        />
      </div>
      <div className="pointer-events-none absolute left-5 top-4 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
        <span className={cx("size-1.5 rounded-full", playing ? "animate-pulse bg-accent" : "bg-muted")} />
        {scene.width}×{scene.height} · {scene.duration}s loop
      </div>
    </div>
  );
}

export function Timeline() {
  const scene = useStore((s) => s.scene);
  const playing = useStore((s) => s.playing);
  const setPlaying = useStore((s) => s.setPlaying);
  const setPhase = useStore((s) => s.setPhase);
  const patchScene = useStore((s) => s.patchScene);
  const range = useRef<HTMLInputElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = clock.phase;
      if (range.current && document.activeElement !== range.current) {
        range.current.value = String(Math.round(p * 1000));
        range.current.style.setProperty("--pct", `${p * 100}%`);
      }
      if (label.current) label.current.textContent = (p * scene.duration).toFixed(2);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scene.duration]);

  return (
    <div className="flex items-center gap-3 rounded-full border border-line bg-panel px-2 py-2">
      <button
        type="button"
        onClick={() => {
          if (playing) setPhase(clock.phase);
          setPlaying(!playing);
        }}
        aria-label={playing ? "Pause" : "Play"}
        className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-fg text-bg"
      >
        {playing ? <Icons.Pause /> : <Icons.Play />}
      </button>
      <span className="w-[92px] shrink-0 font-mono text-xs tabular-nums text-fg">
        <span ref={label}>0.00</span>
        <span className="text-muted"> / {scene.duration.toFixed(2)}s</span>
      </span>
      <input
        ref={range}
        aria-label="Playhead"
        type="range"
        min={0}
        max={1000}
        defaultValue={0}
        onChange={(e) => {
          const p = Number(e.target.value) / 1000;
          setPlaying(false);
          setPhase(p);
          e.target.style.setProperty("--pct", `${p * 100}%`);
        }}
        className="dm-range min-w-0 flex-1"
      />
      <label className="flex shrink-0 items-center gap-1 pr-2 font-mono text-[10px] uppercase tracking-wider text-muted">
        Loop
        <select
          value={scene.duration}
          onChange={(e) => patchScene({ duration: Number(e.target.value) })}
          className="cursor-pointer rounded-full border border-line bg-panel-2 px-2 py-1 text-fg outline-none"
        >
          {[1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((d) => (
            <option key={d} value={d}>
              {d}s
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
