/**
 * Shape sources in the browser: text drawn on a canvas, and uploaded logos.
 * Both are sampled with grid.ts. Safe to import anywhere: without a DOM
 * (tests, server render) text simply has no points yet.
 */
import type { ShapePoint, ShapeSource, SimParams } from "../types";
import { decodePoints, encodePoints, sampleGrid, thinPoints } from "./grid";
import { SHAPE_CAP } from "./params";
import { loadGoogleFont, onFontsLoaded } from "../fonts";

/** Built-in fonts for text shapes: system stacks plus the families Dotmotion bundles. Google Fonts are in ../fonts. */
export const SIM_FONTS: { value: string; label: string }[] = [
  { value: "system-ui", label: "System" },
  { value: "Georgia, serif", label: "Serif" },
  { value: "ui-monospace, monospace", label: "Mono" },
  { value: '"Dotmotion Grotesk"', label: "Grotesk" },
  { value: '"Dotmotion Doto"', label: "Doto" },
  { value: '"Dotmotion Mono"', label: "Space Mono" },
];

const hasDom = () => typeof document !== "undefined";

function makeCanvas(w: number, h: number) {
  const width = Math.max(1, Math.ceil(w));
  const height = Math.max(1, Math.ceil(h));
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}

/* ---------- Text ---------- */

const textCache = new Map<string, ShapePoint[]>();
let fontsHooked = false;

function hookFonts() {
  if (fontsHooked || !hasDom() || !document.fonts) return;
  fontsHooked = true;
  // A font that finishes loading changes the letters: sample again.
  document.fonts.addEventListener("loadingdone", () => textCache.clear());
  onFontsLoaded(() => textCache.clear());
}

export function rasteriseText(source: Extract<ShapeSource, { kind: "text" }>, density: number): ShapePoint[] {
  const lines = source.text.split("\n");
  if (!source.text.trim()) return [];
  const font = `${source.weight} ${source.size}px ${source.font}`;
  const probe = makeCanvas(1, 1).getContext("2d") as CanvasRenderingContext2D | null;
  if (!probe) return [];
  probe.font = font;
  if ("letterSpacing" in probe) probe.letterSpacing = `${source.letterSpacing}px`;
  const lineH = source.size * source.lineHeight;
  const width = Math.max(...lines.map((l) => probe.measureText(l).width)) + source.size * 0.5;
  const height = lines.length * lineH + source.size * 0.5;

  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | null;
  if (!ctx) return [];
  ctx.font = font;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${source.letterSpacing}px`;
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, i) => ctx.fillText(line, canvas.width / 2, canvas.height / 2 + (i - (lines.length - 1) / 2) * lineH));
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return thinPoints(sampleGrid(img, density, { ignoreBackground: false }), SHAPE_CAP).points;
}

/** Points for a shape source, synchronously. Text is cached; logos decode their stored dots. */
export function shapePointsSync(source: ShapeSource, density: number): ShapePoint[] | null {
  if (source.kind === "logo") return decodePoints(source.data);
  if (!hasDom()) return null;
  hookFonts();
  // A Google font is fetched on first use; the letters are redrawn when it arrives.
  if (source.kind === "text") void loadGoogleFont(source.font, source.weight);
  const key = JSON.stringify(source) + "@" + density;
  let pts = textCache.get(key);
  if (!pts) {
    pts = rasteriseText(source, density);
    if (textCache.size > 40) textCache.clear();
    textCache.set(key, pts);
  }
  return pts;
}

export const textPointsFor = (q: SimParams) => (q.source.kind === "text" ? shapePointsSync(q.source, q.density) : null);

/* ---------- Logos ---------- */

export type LogoResult = { data: string; count: number; thinned: boolean };

/** The uploaded file stays in memory for this session only, so density can be changed. */
const logoFiles = new Map<string, File>();
export const rememberLogoFile = (layerId: string, file: File) => void logoFiles.set(layerId, file);
export const hasLogoFile = (layerId: string) => logoFiles.has(layerId);

async function loadImage(file: File): Promise<CanvasImageSource & { width: number; height: number }> {
  const isSvg = file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg");
  if (!isSvg && typeof createImageBitmap === "function") return createImageBitmap(file);
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // SVGs without a size report 0×0: give them one
    if (!img.naturalWidth || !img.naturalHeight) {
      img.width = 512;
      img.height = 512;
    }
    return img;
  } finally {
    // the decoded image keeps its pixels
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

export async function rasteriseLogo(file: File, size: number, density: number, ignoreBackground: boolean): Promise<LogoResult> {
  const img = await loadImage(file);
  const iw = ("naturalWidth" in img && img.naturalWidth) || img.width;
  const ih = ("naturalHeight" in img && img.naturalHeight) || img.height;
  const scale = size / Math.max(iw, ih, 1);
  const w = Math.max(1, Math.round(iw * scale));
  const h = Math.max(1, Math.round(ih * scale));
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | null;
  if (!ctx) throw new Error("Canvas is not available");
  ctx.drawImage(img, 0, 0, w, h);
  const sampled = sampleGrid(ctx.getImageData(0, 0, w, h), density, { ignoreBackground });
  const { points, thinned } = thinPoints(sampled, SHAPE_CAP);
  return { data: encodePoints(points, density), count: points.length, thinned };
}

/** Re-samples the logo uploaded this session; null when there is none (e.g. after a reload). */
export async function resampleLogo(layerId: string, size: number, density: number, ignoreBackground: boolean): Promise<LogoResult | null> {
  const file = logoFiles.get(layerId);
  return file ? rasteriseLogo(file, size, density, ignoreBackground) : null;
}
