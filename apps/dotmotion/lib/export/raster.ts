/** GIF and video export — rendered frame by frame from the live engine in the browser. */
import { applyPalette, GIFEncoder, quantize } from "gifenc";
import { atlasJson, spriteLayout } from "../project";
import { drawScene } from "../render";
import type { Scene } from "../types";

export type Progress = (done: number, total: number) => void;

function makeCanvas(scene: Scene, scale: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(scene.width * scale);
  c.height = Math.round(scene.height * scale);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D isn't available in this browser.");
  return { c, ctx };
}

const nextTick = () => new Promise((r) => setTimeout(r, 0));

export async function exportGif(scene: Scene, opts: { scale: number; fps: number }, onProgress?: Progress) {
  const { c, ctx } = makeCanvas(scene, opts.scale);
  const frames = Math.max(1, Math.round(scene.duration * opts.fps));
  const gif = GIFEncoder();
  const delay = Math.round(1000 / opts.fps);
  // GIF has no partial transparency; transparent scenes keep only fully clear pixels clear
  const transparent = scene.transparent;
  for (let f = 0; f < frames; f++) {
    drawScene(ctx, scene, f / frames, opts.scale);
    const { data } = ctx.getImageData(0, 0, c.width, c.height);
    const palette = quantize(data, 256, transparent ? { format: "rgba4444", oneBitAlpha: true } : { format: "rgb565" });
    const index = applyPalette(data, palette, transparent ? "rgba4444" : "rgb565");
    const tIndex = transparent ? palette.findIndex((p) => p[3] === 0) : -1;
    gif.writeFrame(index, c.width, c.height, {
      palette,
      delay,
      repeat: 0,
      transparent: tIndex >= 0,
      transparentIndex: Math.max(0, tIndex),
      dispose: transparent ? 2 : -1,
    });
    onProgress?.(f + 1, frames);
    if (f % 4 === 0) await nextTick();
  }
  gif.finish();
  return new Blob([gif.bytes() as BlobPart], { type: "image/gif" });
}

const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("This browser couldn't make a PNG."))), "image/png"));

/** One frame as a PNG, keeping the scene's transparency. */
export async function exportPng(scene: Scene, opts: { scale: number; phase: number }) {
  const { c, ctx } = makeCanvas(scene, opts.scale);
  drawScene(ctx, scene, opts.phase, opts.scale);
  return toPng(c);
}

/** Every frame of the loop in one PNG, with a JSON atlas for game engines. */
export async function exportSpriteSheet(scene: Scene, opts: { scale: number; fps: number; maxWidth: number; image: string }, onProgress?: Progress) {
  const frame = makeCanvas(scene, opts.scale);
  const frames = Math.max(1, Math.round(scene.duration * opts.fps));
  const layout = spriteLayout(frames, frame.c.width, frame.c.height, opts.maxWidth);
  const sheet = document.createElement("canvas");
  sheet.width = layout.width;
  sheet.height = layout.height;
  const sheetCtx = sheet.getContext("2d");
  if (!sheetCtx) throw new Error("Canvas 2D isn't available in this browser.");
  for (let f = 0; f < frames; f++) {
    frame.ctx.clearRect(0, 0, frame.c.width, frame.c.height);
    drawScene(frame.ctx, scene, f / frames, opts.scale);
    sheetCtx.drawImage(frame.c, (f % layout.cols) * frame.c.width, Math.floor(f / layout.cols) * frame.c.height);
    onProgress?.(f + 1, frames);
    if (f % 4 === 0) await nextTick();
  }
  const atlas = atlasJson({ name: scene.name, frames, frameWidth: frame.c.width, frameHeight: frame.c.height, cols: layout.cols, fps: opts.fps, image: opts.image });
  return { blob: await toPng(sheet), atlas, frames, ...layout };
}

export function videoSupport() {
  if (typeof MediaRecorder === "undefined") return null;
  const types = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return types.find((t) => MediaRecorder.isTypeSupported(t)) ?? null;
}

/** Records the animation in real time (it takes `loops × duration` seconds). */
export async function exportVideo(
  scene: Scene,
  opts: { scale: number; fps: number; loops: number },
  onProgress?: Progress
) {
  const mime = videoSupport();
  if (!mime) throw new Error("This browser can't record video. Try Chrome, Edge, Firefox or Safari 14.1+.");
  const { c, ctx } = makeCanvas(scene, opts.scale);
  const stream = c.captureStream(opts.fps);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));
  const total = scene.duration * opts.loops * 1000;
  // Video has no transparency; use black for transparent scenes
  drawScene(ctx, scene, 0, opts.scale, "#000000");
  rec.start(250);
  const start = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const el = performance.now() - start;
      drawScene(ctx, scene, (el / 1000 / scene.duration) % 1, opts.scale, "#000000");
      onProgress?.(Math.min(el, total), total);
      if (el >= total) return resolve();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  rec.stop();
  await done;
  return { blob: new Blob(chunks, { type: mime.split(";")[0] }), ext: mime.includes("mp4") ? "mp4" : "webm" };
}

export function download(blob: Blob | string, filename: string, type = "text/plain") {
  const b = typeof blob === "string" ? new Blob([blob], { type }) : blob;
  const url = URL.createObjectURL(b);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
