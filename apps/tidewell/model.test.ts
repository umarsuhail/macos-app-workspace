import { test } from "node:test";
import assert from "node:assert/strict";
import { barHeights, donutSegments, gaugeArc, slicePoint } from "./model";

test("slicePoint maps scene coordinates like an SVG slice crop", () => {
  // Same aspect as the scene: plain scale, no offset
  assert.deepEqual(slicePoint({ x: 800, y: 500 }, { w: 1600, h: 1000 }, { w: 800, h: 500 }), { left: 400, top: 250 });
  // Taller box: scaled by height, sides cropped evenly
  const p = slicePoint({ x: 800, y: 500 }, { w: 1600, h: 1000 }, { w: 300, h: 500 });
  assert.equal(p.top, 250);
  assert.equal(p.left, 150);
  // Wider box: scaled by width, top and bottom cropped evenly
  const q = slicePoint({ x: 0, y: 0 }, { w: 1600, h: 1000 }, { w: 3200, h: 1000 });
  assert.deepEqual(q, { left: 0, top: -500 });
});

test("slicePoint survives an empty box", () => {
  assert.deepEqual(slicePoint({ x: 10, y: 10 }, { w: 1600, h: 1000 }, { w: 0, h: 0 }), { left: 0, top: 0 });
});

test("donutSegments splits the ring by share and leaves gaps", () => {
  const segs = donutSegments([50, 30, 20], 100, 2);
  assert.equal(segs.length, 3);
  assert.deepEqual(segs.map(s => s.offset), [0, 50, 80]);
  assert.deepEqual(segs.map(s => s.length), [48, 28, 18]);
});

test("donutSegments handles zero totals", () => {
  assert.deepEqual(donutSegments([0, 0], 100, 2).map(s => s.length), [0, 0]);
});

test("gaugeArc returns the dash for a share of a half circle", () => {
  const g = gaugeArc(0.5, 40);
  assert.equal(Math.round(g.total * 100) / 100, Math.round(Math.PI * 40 * 100) / 100);
  assert.equal(Math.round(g.filled * 100) / 100, Math.round(Math.PI * 20 * 100) / 100);
  assert.equal(gaugeArc(1.4, 40).filled, gaugeArc(1, 40).filled);
  assert.equal(gaugeArc(-1, 40).filled, 0);
});

test("barHeights scales to the tallest bar with a floor", () => {
  assert.deepEqual(barHeights([0, 5, 10], 4), [4, 50, 100]);
  assert.deepEqual(barHeights([], 4), []);
});
