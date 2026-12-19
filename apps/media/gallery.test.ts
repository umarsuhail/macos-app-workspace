import assert from "node:assert/strict";
import { test } from "node:test";
import { addTags, describeSize, parseTagInput, rangeIds, zoomAt } from "./gallery";
import { archiveUrl } from "./api";

test("rangeIds selects everything between two clicks in either direction", () => {
  const order = ["a", "b", "c", "d", "e"];
  assert.deepEqual(rangeIds(order, "b", "d"), ["b", "c", "d"]);
  assert.deepEqual(rangeIds(order, "e", "c"), ["c", "d", "e"]);
  assert.deepEqual(rangeIds(order, "gone", "c"), ["c"]);
});

test("tag input splits on commas and adding skips tags already there", () => {
  assert.deepEqual(parseTagInput(" beach, , sunset ,2024"), ["beach", "sunset", "2024"]);
  assert.deepEqual(addTags(["Beach"], ["beach", "Dog"]), ["Beach", "Dog"]);
});

test("zoomAt keeps the point under the pointer and re-centres at 1x", () => {
  assert.deepEqual(zoomAt({ zoom: 1, x: 0, y: 0 }, 2, 100, 50), { zoom: 2, x: -100, y: -50 });
  assert.deepEqual(zoomAt({ zoom: 2, x: -100, y: -50 }, 0.25, 0, 0), { zoom: 1, x: 0, y: 0 });
  assert.equal(zoomAt({ zoom: 6, x: 0, y: 0 }, 4, 0, 0).zoom, 8);
});

test("describeSize and archiveUrl", () => {
  assert.equal(describeSize(4032, 3024), "4032 × 3024 · 12.2 MP");
  assert.equal(describeSize(640, 480), "640 × 480");
  assert.equal(describeSize(null, 10), null);
  assert.equal(archiveUrl("p1"), "/api/media/projects/p1/archive");
  assert.equal(archiveUrl("p1", ["a", "b"]), "/api/media/projects/p1/archive?ids=a,b");
});

test("adjustTagCounts moves counts when an image's tags change", async () => {
  const { adjustTagCounts } = await import("./gallery");
  const counts = [{ name: "sunset", count: 2 }, { name: "Beach", count: 1 }];
  assert.deepEqual(adjustTagCounts(counts, ["Beach", "sunset"], ["sunset", "dog"]), [{ name: "sunset", count: 2 }, { name: "dog", count: 1 }]);
  assert.deepEqual(adjustTagCounts(counts, [], ["beach"]), [{ name: "Beach", count: 2 }, { name: "sunset", count: 2 }]);
});
