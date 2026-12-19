// Pure helpers for the gallery and viewer, kept apart from the components so they can be tested.

/** Ids from the anchor to the target in list order, both included (shift-click selection). */
export function rangeIds(order: string[], anchor: string, target: string) {
  const a = order.indexOf(anchor);
  const b = order.indexOf(target);
  if (a < 0 || b < 0) return [target];
  return order.slice(Math.min(a, b), Math.max(a, b) + 1);
}

/** Tags typed into a field: separated by commas, trimmed, empty ones dropped. */
export const parseTagInput = (text: string) => text.split(",").map(tag => tag.trim()).filter(Boolean);

/** Adds tags to a list, skipping ones already there in any case. */
export function addTags(current: string[], added: string[]) {
  const out = [...current];
  for (const tag of added) if (!out.some(t => t.toLowerCase() === tag.toLowerCase())) out.push(tag);
  return out;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 8;
export type View = { zoom: number; x: number; y: number };

/**
 * Zooms by `factor` around a point (relative to the stage's centre), keeping that point
 * under the pointer, as photo apps do. Back at 1× the image re-centres.
 */
export function zoomAt(view: View, factor: number, px: number, py: number): View {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom * factor));
  if (zoom === MIN_ZOOM) return { zoom, x: 0, y: 0 };
  const ratio = zoom / view.zoom;
  return { zoom, x: px - (px - view.x) * ratio, y: py - (py - view.y) * ratio };
}

/** "4032 × 3024 · 12.2 MP", or null when the size isn't known. */
export function describeSize(width: number | null, height: number | null) {
  if (!width || !height) return null;
  const mp = (width * height) / 1e6;
  return `${width} × ${height}${mp >= 1 ? ` · ${mp.toFixed(1)} MP` : ""}`;
}

export type TagCount = { name: string; count: number };

/** Updates a project's tag counts after one image's tags change from `before` to `after`. */
export function adjustTagCounts(counts: TagCount[], before: string[], after: string[]) {
  const key = (t: string) => t.toLowerCase();
  const removed = before.filter(t => !after.some(a => key(a) === key(t)));
  const added = after.filter(t => !before.some(b => key(b) === key(t)));
  let out = counts.map(c => (removed.some(r => key(r) === key(c.name)) ? { ...c, count: c.count - 1 } : c)).filter(c => c.count > 0);
  for (const tag of added) {
    const found = out.find(c => key(c.name) === key(tag));
    out = found ? out.map(c => (c === found ? { ...c, count: c.count + 1 } : c)) : [...out, { name: tag, count: 1 }];
  }
  return out.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
