import type { JsonValue as J } from '../types';
import { pointerPart } from './json';

/** One difference between two JSON documents, at a JSON Pointer path. */
export type Change =
  | { op: 'added'; path: string; after: J }
  | { op: 'removed'; path: string; before: J }
  | { op: 'changed'; path: string; before: J; after: J };

const isPlainObject = (v: J): v is { [key: string]: J } =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

export function deepEqual(a: J, b: J): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const ka = Object.keys(a);
    return ka.length === Object.keys(b).length && ka.every((k) => k in b && deepEqual(a[k], b[k]));
  }
  return false;
}

/** The "id" of every item when all items are objects with distinct primitive ids. */
function ids(list: J[]) {
  const out: string[] = [];
  for (const item of list) {
    if (!isPlainObject(item) || !('id' in item)) return null;
    const id = item.id;
    if (id === null || typeof id === 'object') return null;
    out.push(JSON.stringify(id));
  }
  return new Set(out).size === out.length ? out : null;
}

/**
 * Structural differences from `a` to `b`. List items are matched by their
 * "id" when every item on both sides has a distinct one, so a reordered list
 * of records shows only real changes; otherwise lists compare by position.
 */
export function diffJson(a: J, b: J, path = '', out: Change[] = []): Change[] {
  if (Array.isArray(a) && Array.isArray(b)) {
    const ia = ids(a);
    const ib = ids(b);
    if (ia && ib && a.length && b.length) {
      const where = new Map(ib.map((id, i) => [id, i]));
      ia.forEach((id, i) => {
        const j = where.get(id);
        if (j === undefined) out.push({ op: 'removed', path: `${path}/${i}`, before: a[i] });
        else diffJson(a[i], b[j], `${path}/${i}`, out);
      });
      const inA = new Set(ia);
      ib.forEach((id, j) => {
        if (!inA.has(id)) out.push({ op: 'added', path: `${path}/${j}`, after: b[j] });
      });
      return out;
    }
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (i >= a.length) out.push({ op: 'added', path: `${path}/${i}`, after: b[i] });
      else if (i >= b.length) out.push({ op: 'removed', path: `${path}/${i}`, before: a[i] });
      else diffJson(a[i], b[i], `${path}/${i}`, out);
    }
    return out;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    for (const k of Object.keys(a)) {
      const p = `${path}/${pointerPart(k)}`;
      if (k in b) diffJson(a[k], b[k], p, out);
      else out.push({ op: 'removed', path: p, before: a[k] });
    }
    for (const k of Object.keys(b)) {
      if (!(k in a)) out.push({ op: 'added', path: `${path}/${pointerPart(k)}`, after: b[k] });
    }
    return out;
  }
  if (!deepEqual(a, b)) out.push({ op: 'changed', path, before: a, after: b });
  return out;
}
