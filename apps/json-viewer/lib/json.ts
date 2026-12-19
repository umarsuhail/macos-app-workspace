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

/** One JSON Pointer segment (RFC 6901): "~" becomes "~0" and "/" becomes "~1". */
export const pointerPart = (key: string | number) =>
  String(key).replace(/~/g, '~0').replace(/\//g, '~1');

/** Readable path for a pointer, such as $.team.members[0].name. */
export function pointerToPath(pointer: string) {
  if (!pointer) return '$';
  return (
    '$' +
    pointer
      .slice(1)
      .split('/')
      .map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'))
      .map((k) => (/^\d+$/.test(k) ? `[${k}]` : /^[A-Za-z_$][\w$]*$/.test(k) ? `.${k}` : `[${JSON.stringify(k)}]`))
      .join('')
  );
}

/** Copy with the keys of every object in alphabetical order; arrays keep their order. */
export function sortKeys(value: J): J {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    const out: { [key: string]: J } = {};
    for (const key of Object.keys(value).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
      out[key] = sortKeys(value[key]);
    }
    return out;
  }
  return value;
}

/**
 * Finds keys and values containing the query (case-insensitive). Returns the
 * matching pointers in document order and every pointer that has to be shown
 * to reach them (the matches, their ancestors, and everything inside a match).
 */
export function searchTree(value: J, query: string) {
  const matches: string[] = [];
  const visible = new Set<string>();
  const q = query.trim().toLowerCase();
  if (!q) return { matches, visible };
  function addAll(node: J, path: string) {
    visible.add(path);
    if (node !== null && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) addAll(v, `${path}/${pointerPart(k)}`);
    }
  }
  function walk(node: J, path: string, label: string): boolean {
    const container = node !== null && typeof node === 'object';
    const hit = `${label} ${container ? '' : String(node)}`.toLowerCase().includes(q);
    if (hit) matches.push(path);
    let below = false;
    if (container) {
      for (const [k, v] of Object.entries(node)) {
        if (walk(v, `${path}/${pointerPart(k)}`, k)) below = true;
      }
    }
    if (hit) addAll(node, path);
    if (hit || below) visible.add(path);
    return hit || below;
  }
  walk(value, '', 'root');
  return { matches, visible };
}
