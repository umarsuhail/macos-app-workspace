import { test } from "node:test";
import assert from "node:assert/strict";
import { barHeights, donutSegments, gaugeArc, heatLevel, linePath, pointAt, radarPoints, rankBy, slicePoint } from "./model";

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

test("linePath draws a line and a closed area across the box", () => {
  const p = linePath([0, 10, 5], { w: 100, h: 50 }, 0);
  assert.deepEqual(p.points, [{ x: 0, y: 50 }, { x: 50, y: 0 }, { x: 100, y: 25 }]);
  assert.equal(p.line, "M0 50L50 0L100 25");
  assert.equal(p.area, "M0 50L50 0L100 25L100 50L0 50Z");
  // Padding keeps the peak off the top edge, and a flat series sits mid-box
  assert.equal(linePath([3, 10], { w: 10, h: 100 }, 10).points[1].y, 10);
  assert.deepEqual(linePath([4, 4], { w: 10, h: 20 }, 0).points.map(q => q.y), [10, 10]);
  assert.deepEqual(linePath([], { w: 10, h: 20 }, 0), { points: [], line: "", area: "" });
});

test("radarPoints spreads values clockwise from the top", () => {
  const pts = radarPoints([1, 1, 1, 1], 10, { x: 50, y: 50 });
  const r = (n: number) => Math.round(n * 1000) / 1000;
  assert.deepEqual(pts.map(p => ({ x: r(p.x), y: r(p.y) })), [
    { x: 50, y: 40 }, { x: 60, y: 50 }, { x: 50, y: 60 }, { x: 40, y: 50 },
  ]);
  // Values are shares of the radius and are clamped to 0..1
  const half = radarPoints([0.5, 2, -1], 10, { x: 0, y: 0 });
  assert.equal(r(half[0].y), -5);
  assert.equal(r(Math.hypot(half[1].x, half[1].y)), 10);
  assert.deepEqual(half[2], { x: 0, y: 0 });
});

test("heatLevel buckets readings into 5 steps", () => {
  assert.equal(heatLevel(0, 0, 10), 0);
  assert.equal(heatLevel(10, 0, 10), 4);
  assert.equal(heatLevel(5, 0, 10), 2);
  assert.equal(heatLevel(99, 0, 10), 4);
  assert.equal(heatLevel(3, 3, 3), 0);
});

test("rankBy sorts high to low and gives widths in % of the top", () => {
  const out = rankBy([{ id: "a", v: 2 }, { id: "b", v: 8 }, { id: "c", v: 4 }], x => x.v);
  assert.deepEqual(out.map(o => o.item.id), ["b", "c", "a"]);
  assert.deepEqual(out.map(o => o.width), [100, 50, 25]);
});

test("linePath can share a scale between two series", () => {
  const p = linePath([5, 10], { w: 10, h: 100 }, 0, [0, 10]);
  assert.deepEqual(p.points.map(q => q.y), [50, 0]);
});

test("pointAt walks along a polyline by share of its width", () => {
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 20 }, { x: 20, y: 0 }];
  assert.deepEqual(pointAt(pts, 0), { x: 0, y: 0 });
  assert.deepEqual(pointAt(pts, 0.25), { x: 5, y: 10 });
  assert.deepEqual(pointAt(pts, 1), { x: 20, y: 0 });
  assert.deepEqual(pointAt(pts, 2), { x: 20, y: 0 });
  assert.deepEqual(pointAt([], 0.5), { x: 0, y: 0 });
});
