import type { JsonValue as J } from '../types';
import { pointerPart } from './json';

/** A spreadsheet-style view of a list: one row per item, one column per key. */
export type Cell = J | undefined;
export type TableRow = { path: string; cells: Cell[] };
export type Table = { columns: string[]; rows: TableRow[] };

const isPlainObject = (v: J | undefined): v is { [key: string]: J } =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

/** Nested objects become dotted columns ("author.name"); lists stay as one cell. */
function flatten(obj: { [key: string]: J }, prefix = '', out: Record<string, J> = {}) {
  for (const [k, v] of Object.entries(obj)) {
    if (isPlainObject(v) && Object.keys(v).length) flatten(v, `${prefix}${k}.`, out);
    else out[prefix + k] = v;
  }
  return out;
}

/**
 * Builds a table from a list (of objects or plain values) or from an object
 * whose values are all objects (each key becomes a row). Returns null for
 * anything else. Row paths are JSON Pointers relative to the value given.
 */
export function tableOf(value: J): Table | null {
  let entries: [string, J][];
  let keyed = false;
  if (Array.isArray(value)) {
    entries = value.map((v, i) => [String(i), v]);
  } else if (isPlainObject(value)) {
    entries = Object.entries(value);
    if (!entries.length || !entries.every(([, v]) => isPlainObject(v))) return null;
    keyed = true;
  } else return null;

  const columns: string[] = keyed ? ['(key)'] : [];
  const seen = new Set(columns);
  const flat = entries.map(([k, v]) => {
    const record: Record<string, J> = isPlainObject(v) ? flatten(v) : { '(value)': v };
    if (keyed) record['(key)'] = k;
    for (const col of Object.keys(record)) {
      if (!seen.has(col)) {
        seen.add(col);
        columns.push(col);
      }
    }
    return { path: `/${pointerPart(k)}`, record };
  });
  return {
    columns,
    rows: flat.map(({ path, record }) => ({
      path,
      cells: columns.map((c) => (c in record ? record[c] : undefined)),
    })),
  };
}

/** Sorts rows by one column. Numbers sort by value, text naturally, and empty cells go last. */
export function sortRows(rows: TableRow[], column: number, dir: 'asc' | 'desc'): TableRow[] {
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a.cells[column];
    const y = b.cells[column];
    if (x === undefined || y === undefined) return x === y ? 0 : x === undefined ? 1 : -1;
    if (typeof x === 'number' && typeof y === 'number') return (x - y) * sign;
    const sx = typeof x === 'string' ? x : JSON.stringify(x);
    const sy = typeof y === 'string' ? y : JSON.stringify(y);
    return sx.localeCompare(sy, undefined, { numeric: true, sensitivity: 'base' }) * sign;
  });
}

/** Text shown in a table cell. */
export const cellText = (cell: Cell) =>
  cell === undefined ? '' : typeof cell === 'string' ? cell : JSON.stringify(cell);

/** Every place in the document that can be shown as a table, as JSON Pointers (at most `max`). */
export function tableSources(value: J, max = 50): string[] {
  const out: string[] = [];
  function walk(node: J, path: string) {
    if (out.length >= max || node === null || typeof node !== 'object') return;
    const t = tableOf(node);
    if (t && t.rows.length && (t.columns.length > 1 || Array.isArray(node))) out.push(path);
    for (const [k, v] of Object.entries(node)) walk(v, `${path}/${pointerPart(k)}`);
  }
  walk(value, '');
  return out;
}

/** The value at a JSON Pointer, or undefined when nothing is there. */
export function valueAt(root: J, pointer: string): J | undefined {
  if (!pointer) return root;
  let node: J | undefined = root;
  for (const raw of pointer.slice(1).split('/')) {
    const key = raw.replace(/~1/g, '/').replace(/~0/g, '~');
    if (node === null || typeof node !== 'object') return undefined;
    node = Array.isArray(node) ? node[Number(key)] : node[key];
    if (node === undefined) return undefined;
  }
  return node;
}
