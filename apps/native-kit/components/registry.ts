/**
 * The same registry the native-kit CLI installs from (registry/<platform>/<name>.json).
 * Indexes load with the app; each component's source loads when it's opened.
 */
export type Platform = "web" | "native";
export type IndexEntry = {
  name: string;
  kind: "component" | "template";
  category: string;
  title: string;
  description: string;
  registryDependencies: string[];
};
export type RegistryFile = { path: string; type: string; content: string };
export type RegistryItem = IndexEntry & { platform: Platform; dependencies: string[]; files: RegistryFile[] };
export type Component = IndexEntry & { platforms: Platform[] };

import nativeIndex from "../registry/native/index.json";
import webIndex from "../registry/web/index.json";

const indexes: Record<Platform, IndexEntry[]> = {
  web: webIndex.items as IndexEntry[],
  native: nativeIndex.items as IndexEntry[],
};

export function getIndex(platform: Platform): IndexEntry[] {
  return indexes[platform] ?? [];
}

export function hasItem(platform: Platform, name: string) {
  return getIndex(platform).some((item) => item.name === name);
}

// Each item's JSON is bundled as its own chunk and fetched when it's opened.
export async function loadItem(platform: Platform, name: string): Promise<RegistryItem | null> {
  if (!hasItem(platform, name)) return null;
  const loaded = platform === "web" ? await import(`../registry/web/${name}.json`) : await import(`../registry/native/${name}.json`);
  return (loaded.default ?? loaded) as RegistryItem;
}

export const CATEGORY_ORDER = ["Actions", "Forms", "Data display", "Feedback", "Overlays", "Navigation", "Typography", "Layout", "Effects", "Animation", "Theming"];

/** The Dotmotion-powered components are filed as "animation" by scripts/build-kit-motion.mjs. */
const categoryOf = (c: string | undefined) => (c === "animation" ? "Animation" : (c ?? "Other"));

/** Components (not core, demo screens or templates), with the platforms they exist on. */
export const components: Component[] = (() => {
  const all = new Map<string, Component>();
  for (const platform of ["web", "native"] as Platform[])
    for (const i of getIndex(platform)) {
      if (i.kind === "template" || i.name === "core" || i.name === "demo") continue;
      const seen = all.get(i.name);
      if (seen) seen.platforms.push(platform);
      else all.set(i.name, { ...i, category: categoryOf(i.category), platforms: [platform] });
    }
  return [...all.values()];
})();

/** Components grouped by category, in nav order, alphabetical inside each. */
export const categories: { name: string; items: Component[] }[] = CATEGORY_ORDER.map((name) => ({
  name,
  items: components.filter((c) => c.category === name).sort((a, b) => a.title.localeCompare(b.title)),
})).filter((c) => c.items.length);

/** Every component in nav order, for previous / next links. */
export const orderedComponents = categories.flatMap((c) => c.items);

export const templates: (IndexEntry & { platform: Platform })[] = (["web", "native"] as Platform[]).flatMap((platform) =>
  getIndex(platform).filter((i) => i.kind === "template").map((i) => ({ ...i, platform }))
);
