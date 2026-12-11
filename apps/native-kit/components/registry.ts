/**
 * The same registry the native-kit CLI installs from (registry/<platform>/<name>.json).
 * Indexes load with the app; each component's source loads when it's opened.
 */
export type Platform = "web" | "native";
export type IndexEntry = {
  name: string;
  kind: "component" | "template";
  /** "animation": the Dotmotion-powered components, listed on their own. */
  category?: "animation";
  title: string;
  description: string;
  registryDependencies: string[];
};
export type RegistryFile = { path: string; type: string; content: string };
export type RegistryItem = IndexEntry & { platform: Platform; dependencies: string[]; files: RegistryFile[] };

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
  const loaded = platform === "web"
    ? await import(`../registry/web/${name}.json`)
    : await import(`../registry/native/${name}.json`);
  return (loaded.default ?? loaded) as RegistryItem;
}

/** Components shown in the explorer: everything except core, the mobile demo and the animations. */
export function getComponents(category?: "animation"): (IndexEntry & { platforms: Platform[] })[] {
  const all = new Map<string, IndexEntry & { platforms: Platform[] }>();
  for (const platform of ["web", "native"] as Platform[])
    for (const i of getIndex(platform)) {
      if (i.kind === "template" || i.name === "core" || i.name === "demo" || i.category !== category) continue;
      const seen = all.get(i.name);
      if (seen) seen.platforms.push(platform);
      else all.set(i.name, { ...i, platforms: [platform] });
    }
  return [...all.values()].sort((a, b) => a.title.localeCompare(b.title));
}

export function getTemplates(): (IndexEntry & { platform: Platform })[] {
  return (["web", "native"] as Platform[]).flatMap((platform) =>
    getIndex(platform).filter((i) => i.kind === "template").map((i) => ({ ...i, platform }))
  );
}
