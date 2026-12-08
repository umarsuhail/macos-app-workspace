import assert from "node:assert/strict";
import { test } from "node:test";
import type { ShapePoint } from "../types";
import { decodePoints, encodePoints, sampleGrid, thinPoints, type Pixels } from "./grid";

/** A w×h RGBA image filled with `bg`, with a filled square [x0,x1)×[y0,y1) of `fg`. */
function image(w: number, h: number, bg: number[], fg: number[], x0: number, y0: number, x1: number, y1: number): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = x >= x0 && x < x1 && y >= y0 && y < y1 ? fg : bg;
      data.set(c, (y * w + x) * 4);
    }
  return { width: w, height: h, data };
}

const RED = [255, 0, 0, 255];
const WHITE = [255, 255, 255, 255];
const CLEAR = [0, 0, 0, 0];

test("samples a centred opaque square into one point per cell", () => {
  const pts = sampleGrid(image(20, 20, CLEAR, RED, 5, 5, 15, 15), 2, { ignoreBackground: false });
  assert.equal(pts.length, 25);
  for (const p of pts) {
    assert.ok(Math.abs(p.x) <= 5 && Math.abs(p.y) <= 5, `point ${p.x},${p.y} outside the square`);
    assert.equal(p.color, "#ff0000");
  }
});

test("skips transparent pixels", () => {
  const pts = sampleGrid(image(10, 10, CLEAR, [255, 0, 0, 100], 0, 0, 10, 10), 2, { ignoreBackground: false });
  assert.equal(pts.length, 0);
});

test("ignoreBackground drops pixels matching the corner colour", () => {
  const img = image(20, 20, WHITE, RED, 5, 5, 15, 15);
  const without = sampleGrid(img, 2, { ignoreBackground: false });
  const withIgnore = sampleGrid(img, 2, { ignoreBackground: true });
  assert.equal(without.length, 100);
  assert.equal(withIgnore.length, 25);
  assert.ok(withIgnore.every((p) => p.color === "#ff0000"));
});

test("an image with no opaque pixels gives no points", () => {
  assert.deepEqual(sampleGrid(image(8, 8, CLEAR, CLEAR, 0, 0, 0, 0), 2, { ignoreBackground: false }), []);
});

test("thinPoints caps evenly and reports thinning", () => {
  const many: ShapePoint[] = Array.from({ length: 10_000 }, (_, i) => ({ x: i % 100, y: Math.floor(i / 100), color: "#fff" }));
  const a = thinPoints(many, 3000);
  assert.equal(a.points.length, 3000);
  assert.equal(a.thinned, true);
  const few = many.slice(0, 500);
  const b = thinPoints(few, 3000);
  assert.equal(b.points.length, 500);
  assert.equal(b.thinned, false);
});

test("encodePoints / decodePoints round-trip", () => {
  const pts = sampleGrid(image(40, 30, CLEAR, RED, 4, 4, 30, 20), 3, { ignoreBackground: false });
  pts[3] = { ...pts[3], color: "#00ff00" }; // a second colour
  const back = decodePoints(encodePoints(pts, 3));
  assert.deepEqual(back, pts);
});

test("3000 points in 3 colours encode under 20 KB", () => {
  const colors = ["#112233", "#ff8800", "#ffffff"];
  const pts: ShapePoint[] = [];
  for (let y = 0; y < 60; y++)
    for (let x = 0; x < 50; x++) pts.push({ x: x * 4 - 100, y: y * 4 - 120, color: colors[Math.floor(x / 17)] });
  const s = encodePoints(pts, 4);
  assert.ok(s.length < 20_000, `encoded length ${s.length}`);
  assert.deepEqual(decodePoints(s), pts);
});
