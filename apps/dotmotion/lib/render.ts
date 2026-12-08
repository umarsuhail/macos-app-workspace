/** Draws primitives on a 2D canvas — used by the live preview, GIF and video export. */
import { scenePrims } from "./generators";
import type { Prim, Scene } from "./types";

export function drawPrims(ctx: CanvasRenderingContext2D, prims: Prim[]) {
  for (const p of prims) {
    if (p.o <= 0.001) continue;
    ctx.globalAlpha = Math.min(1, p.o);
    switch (p.kind) {
      case "circle":
        ctx.beginPath();
        ctx.arc(p.cx, p.cy, Math.max(0, p.r), 0, Math.PI * 2);
        if (p.fill) {
          ctx.fillStyle = p.fill;
          ctx.fill();
        }
        if (p.stroke) {
          ctx.strokeStyle = p.stroke;
          ctx.lineWidth = p.sw ?? 1;
          ctx.stroke();
        }
        break;
      case "rect": {
        ctx.save();
        ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
        if (p.rot) ctx.rotate((p.rot * Math.PI) / 180);
        ctx.beginPath();
        ctx.roundRect(-p.w / 2, -p.h / 2, Math.max(0, p.w), Math.max(0, p.h), Math.max(0, Math.min(p.rx, p.w / 2, p.h / 2)));
        if (p.fill) {
          ctx.fillStyle = p.fill;
          ctx.fill();
        }
        if (p.stroke) {
          ctx.strokeStyle = p.stroke;
          ctx.lineWidth = p.sw ?? 1;
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case "line":
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1);
        ctx.lineTo(p.x2, p.y2);
        ctx.strokeStyle = p.stroke;
        ctx.lineWidth = p.sw;
        ctx.lineCap = "round";
        ctx.stroke();
        break;
    }
  }
  ctx.globalAlpha = 1;
}

/** Draws the whole scene at phase p into a canvas sized width×height×scale. */
export function drawScene(ctx: CanvasRenderingContext2D, scene: Scene, p: number, scale = 1, opaqueFallback?: string) {
  const { width: W, height: H } = scene;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, scene.radius);
  ctx.clip();
  const bg = scene.transparent ? opaqueFallback : scene.background;
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
  }
  drawPrims(ctx, scenePrims(scene, p));
  ctx.restore();
}
