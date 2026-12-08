/**
 * Mounts the live runtime on a <canvas>: sizing, the animation loop, pointer
 * and touch input, pausing when off-screen or when the visitor prefers
 * reduced motion. Used by the exported Next.js component and by the editor's
 * preview, so what you try is what you ship.
 */
import { drawPrims } from "../../render";
import { createRuntime, type LiveConfig, type LiveOptions } from "./core";

export type MountOptions = LiveOptions & {
  paused?: boolean;
  /** Tap or click to play the loop from the start. Default true. */
  replayOnTap?: boolean;
  /** Keep moving when the visitor prefers reduced motion. Default false. */
  ignoreReducedMotion?: boolean;
};

export type Mounted = { update(o: MountOptions): void; replay(): void; destroy(): void };

export function mountCanvas(canvas: HTMLCanvasElement, config: LiveConfig, initial: MountOptions): Mounted {
  let opts: MountOptions = { replayOnTap: true, ...initial };
  const rt = createRuntime(config, opts);
  const ctx = canvas.getContext("2d");
  let visible = true;
  let raf = 0;
  let last = 0;
  let scale = 1;
  const reduce = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;

  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || config.width;
    scale = w / config.width;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(config.height * scale * dpr);
  };
  resize();
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  ro?.observe(canvas);
  const io = typeof IntersectionObserver === "function" ? new IntersectionObserver(([e]) => (visible = e.isIntersecting)) : null;
  io?.observe(canvas);

  const toScene = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * config.width, ((e.clientY - r.top) / r.height) * config.height] as const;
  };
  const onMove = (e: PointerEvent) => rt.pointer(...toScene(e));
  const onLeave = () => rt.pointer(null, null);
  const onDown = (e: PointerEvent) => {
    rt.pointer(...toScene(e));
    if (opts.replayOnTap) rt.replay();
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("pointercancel", onLeave);

  const draw = () => {
    if (!ctx) return;
    const dpr = canvas.width / Math.max(1, config.width * scale);
    const k = scale * dpr;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, config.width, config.height);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, config.width, config.height, config.radius);
    ctx.clip();
    if (config.background) {
      ctx.fillStyle = config.background;
      ctx.fillRect(0, 0, config.width, config.height);
    }
    drawPrims(ctx, rt.prims());
    ctx.restore();
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    const still = opts.paused || !visible || (reduce?.matches && !opts.ignoreReducedMotion);
    rt.tick(still ? 0 : dt);
    draw();
  };
  rt.tick(0);
  draw();
  raf = requestAnimationFrame(frame);

  return {
    update(o) {
      opts = { ...opts, ...o };
      rt.update(o);
    },
    replay: () => rt.replay(),
    destroy() {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointercancel", onLeave);
    },
  };
}
