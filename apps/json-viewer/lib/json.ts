import type { JsonValue as J } from '../types';
export const example = {
  project: 'Clear JSON',
  version: '1.0.0',
  description: 'A little clarity for your data.',
  active: true,
  team: {
    name: 'Design engineering',
    members: [
      { id: 1, name: 'Alex Morgan', role: 'Developer', online: true },
      { id: 2, name: 'Sam Taylor', role: 'Designer', online: false },
    ],
  },
  settings: { theme: 'light', notifications: true, refreshInterval: 30 },
  tags: ['simple', 'readable', 'private'],
  lastUpdated: null,
};
export const kind = (v: J) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
export type JsonNodeSelection = { path: string; value: J };

export function collectNonEmptyObjects(value: J): JsonNodeSelection[] {
  const selections: JsonNodeSelection[] = [];
  function walk(node: J, path: string) {
    if (node === null || typeof node !== 'object') return;
    for (const [key, child] of Object.entries(node)) {
      const childPath = `${path}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`;
      if (child !== null && typeof child === 'object' && !Array.isArray(child) && Object.keys(child).length > 0) {
        selections.push({ path: childPath, value: child });
      }
      walk(child, childPath);
    }
  }
  if (value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > 0) {
    selections.push({ path: '', value });
  }
  walk(value, '');
  return selections;
}

export function analyze(v: J) {
  const counts: Record<string, number> = {
    object: 0,
    array: 0,
    string: 0,
    number: 0,
    boolean: 0,
    null: 0,
  };
  let depth = 0,
    keys = 0;
  function walk(x: J, d: number) {
    counts[kind(x)]++;
    depth = Math.max(depth, d);
    if (x !== null && typeof x === 'object') {
      if (!Array.isArray(x)) keys += Object.keys(x).length;
      Object.values(x).forEach((y) => walk(y, d + 1));
    }
  }
  walk(v, 0);
  return { counts, depth, keys, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}
