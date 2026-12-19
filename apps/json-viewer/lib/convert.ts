import type { JsonValue as J } from '../types';
import { tableOf, cellText } from './table';

/**
 * Exports of a JSON document: TypeScript types and a JSON Schema inferred
 * from the data, YAML, and CSV for lists.
 */

type Prim = 'string' | 'integer' | 'number' | 'boolean' | 'null';
type Shape = {
  prims: Prim[];
  object?: { total: number; keys: Map<string, { shape: Shape; count: number }> };
  array?: Shape;
};

const empty = (): Shape => ({ prims: [] });

function addPrim(s: Shape, p: Prim) {
  if (!s.prims.includes(p)) s.prims.push(p);
}

/** Merges a value into a shape, so list items with different keys combine into one type. */
function absorb(s: Shape, v: J): Shape {
  if (v === null) addPrim(s, 'null');
  else if (typeof v === 'string') addPrim(s, 'string');
  else if (typeof v === 'boolean') addPrim(s, 'boolean');
  else if (typeof v === 'number') addPrim(s, Number.isInteger(v) ? 'integer' : 'number');
  else if (Array.isArray(v)) {
    s.array ??= empty();
    for (const item of v) absorb(s.array, item);
  } else {
    s.object ??= { total: 0, keys: new Map() };
    s.object.total++;
    for (const [k, child] of Object.entries(v)) {
      const entry = s.object.keys.get(k) ?? { shape: empty(), count: 0 };
      entry.count++;
      absorb(entry.shape, child);
      s.object.keys.set(k, entry);
    }
  }
  return s;
}

const isEmpty = (s: Shape) => !s.prims.length && !s.object && !s.array;

const pascal = (text: string) =>
  text
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('')
    .replace(/^(\d)/, '_$1') || 'Item';

const singular = (word: string) =>
  /ies$/i.test(word) ? word.slice(0, -3) + 'y' : /[^s]s$/i.test(word) ? word.slice(0, -1) : word;

const tsKey = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));

export function toTypeScript(value: J, rootName = 'Root'): string {
  const defs: string[] = [];
  const used = new Set<string>();
  const unique = (base: string) => {
    let name = base;
    for (let n = 2; used.has(name); n++) name = `${base}${n}`;
    used.add(name);
    return name;
  };

  function iface(obj: NonNullable<Shape['object']>, name: string) {
    const slot = defs.length;
    defs.push('');
    const lines = [...obj.keys].map(([k, { shape, count }]) => {
      const optional = count < obj.total ? '?' : '';
      return `  ${tsKey(k)}${optional}: ${expr(shape, k, false)};`;
    });
    defs[slot] = `export interface ${name} {\n${lines.join('\n')}\n}`;
  }

  function expr(s: Shape, hint: string, inList: boolean): string {
    const parts: string[] = [];
    for (const p of s.prims) {
      const t = p === 'integer' ? 'number' : p;
      if (!parts.includes(t)) parts.push(t);
    }
    if (s.object) {
      const name = unique(pascal(inList ? singular(hint) : hint));
      parts.push(name);
      iface(s.object, name);
    }
    if (s.array) {
      const inner = isEmpty(s.array) ? 'unknown' : expr(s.array, hint, true);
      parts.push(inner.includes(' | ') ? `(${inner})[]` : `${inner}[]`);
    }
    return parts.join(' | ') || 'unknown';
  }

  const root = absorb(empty(), value);
  if (root.object && !root.array && !root.prims.length) {
    iface(root.object, unique(rootName));
  } else {
    const slot = defs.length;
    defs.push('');
    used.add(rootName);
    defs[slot] = `export type ${rootName} = ${expr(root, 'item', true)};`;
  }
  return defs.join('\n\n') + '\n';
}

type Schema = Record<string, unknown>;

function schemaOf(s: Shape): Schema {
  const variants: Schema[] = [];
  const prims = s.prims.includes('number') ? s.prims.filter((p) => p !== 'integer') : s.prims;
  if (s.object) {
    const properties: Record<string, Schema> = {};
    const required: string[] = [];
    for (const [k, { shape, count }] of s.object.keys) {
      properties[k] = schemaOf(shape);
      if (count === s.object.total) required.push(k);
    }
    const obj: Schema = { type: 'object', properties };
    if (required.length) obj.required = required;
    variants.push(obj);
  }
  if (s.array) variants.push({ type: 'array', items: isEmpty(s.array) ? {} : schemaOf(s.array) });
  if (!variants.length) {
    if (!prims.length) return {};
    return { type: prims.length === 1 ? prims[0] : prims };
  }
  if (prims.length) variants.push({ type: prims.length === 1 ? prims[0] : prims });
  return variants.length === 1 ? variants[0] : { anyOf: variants };
}

export function toJsonSchema(value: J): Schema {
  return { $schema: 'https://json-schema.org/draft/2020-12/schema', ...schemaOf(absorb(empty(), value)) };
}

const YAML_RESERVED = /^(true|false|yes|no|on|off|y|n|null|~)$/i;

function yamlString(s: string) {
  const plain =
    s.length > 0 &&
    s.trim() === s &&
    !YAML_RESERVED.test(s) &&
    !/^[-+]?(\d|\.\d)/.test(s) &&
    !/^(\.inf|\.nan|0x|0o)/i.test(s) &&
    !/^[-?:,[\]{}#&*!|>'"%@`]/.test(s) &&
    !/: |:$| #|[\n\r\t]/.test(s);
  return plain ? s : JSON.stringify(s);
}

function yamlScalar(v: J) {
  if (v === null) return 'null';
  if (typeof v === 'string') return yamlString(v);
  return String(v);
}

function yamlLines(v: J, indent: number): string[] {
  const pad = ' '.repeat(indent);
  if (Array.isArray(v)) {
    if (!v.length) return [pad + '[]'];
    return v.flatMap((item) => {
      const lines = yamlLines(item, indent + 2);
      return [pad + '- ' + lines[0].trimStart(), ...lines.slice(1)];
    });
  }
  if (v !== null && typeof v === 'object') {
    const entries = Object.entries(v);
    if (!entries.length) return [pad + '{}'];
    return entries.flatMap(([k, child]) => {
      const key = pad + yamlString(k) + ':';
      const nested = child !== null && typeof child === 'object' && Object.keys(child).length > 0;
      if (!nested) return [`${key} ${yamlLines(child, 0)[0]}`];
      return [key, ...yamlLines(child, indent + 2)];
    });
  }
  return [pad + yamlScalar(v)];
}

export function toYaml(value: J): string {
  return yamlLines(value, 0).join('\n') + '\n';
}

const csvCell = (text: string) => (/[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);

export function toCsv(value: J): string {
  const table = tableOf(value);
  if (!table) throw new Error('CSV needs a list, or an object whose values are all objects');
  return [
    table.columns.map(csvCell).join(','),
    ...table.rows.map((r) => r.cells.map((c) => csvCell(c === null ? '' : cellText(c))).join(',')),
  ].join('\r\n');
}
